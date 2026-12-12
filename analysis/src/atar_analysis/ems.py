"""Slučajevi požara iz Copernicus EMS Rapid Mapping aktivacija.

EMS za svaki dan požara objavi granicu izgorelog (DEL, MONITnn), nacrtanu sa snimka
visoke rezolucije. Proizvodi su zbirni: svaki sadrži sve izgorelo do svog snimka.
Iz njih pravimo:

- jedan slučaj po području (AOI): konačna granica izgorelog;
- slučajeve "prirast": deo koji je izgoreo između dva uzastopna snimka. Njegov prozor
  je kratak (dan-dva), pa se na njemu meri koliko detektor kasni.

Proizvodi nacrtani sa Sentinel-2 se preskaču, jer isti snimci posle ulaze u detektor.

Pokretanje (posle preuzimanja u data/raw/ems, vidi `download`):
    uv run python -m atar_analysis.ems EMSR914
"""

from __future__ import annotations

import json
import re
import sys
import zipfile
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path

import geopandas as gpd
import requests
from shapely import make_valid, set_precision
from shapely.geometry import MultiPolygon, Polygon, mapping
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

from atar_analysis.cases import CASES_DIR

API = "https://rapidmapping.emergency.copernicus.eu/backend/dashboard-api/public-activations/"
RAW_DIR = Path(__file__).resolve().parents[2] / "data" / "raw" / "ems"
EXCLUDED_SENSORS = {"Sentinel-2"}
# Koliko pre prijavljenog početka događaja otvaramo prozor: požar može da krene ranije.
LEAD = timedelta(days=7)
# Prirast manji od ovoga je uglavnom razlika u crtanju ivice, ne nova opožarena površina.
MIN_INCREMENT_HA = 5.0
UTM_34N = "EPSG:32634"
SIMPLIFY_DEG = 0.0001  # ~10 m, jedan Sentinel-2 piksel
COORD_GRID = 1e-6  # ~0,1 m
MIN_PART_M2 = 500  # pet Sentinel-2 piksela; manji delovi i rupe se izbacuju


@dataclass(frozen=True)
class Product:
    aoi: int
    aoi_name: str
    name: str  # npr. DEL_MONIT03
    acquired: datetime
    sensors: tuple[str, ...]
    url: str

    @property
    def zip_path(self) -> Path:
        return RAW_DIR / self.url.rsplit("/", 1)[-1]


def activation(code: str) -> dict:
    path = RAW_DIR / f"{code}.json"
    if not path.exists():
        RAW_DIR.mkdir(parents=True, exist_ok=True)
        response = requests.get(API, params={"code": code}, timeout=60)
        response.raise_for_status()
        path.write_text(response.text)
    data = json.loads(path.read_text())
    return data["results"][0] if "results" in data else data


def delineations(act: dict) -> list[Product]:
    """Granice izgorelog koje se mogu preuzeti, bez onih sa Sentinel-2.

    Uzimaju se DEL proizvodi (granica, dnevno praćenje). Područje koje nema nijedan
    takav dobija GRA proizvod (procena štete), jer i on nosi granicu izgorelog.
    """
    products = []
    for aoi in act["aois"]:
        by_type: dict[str, list[Product]] = {"DEL": [], "GRA": []}
        for p in aoi["products"]:
            if p["type"] not in by_type or not p.get("downloadPath"):
                continue
            sensors = tuple(sorted({i["sensorName"] for i in p["images"]}))
            if EXCLUDED_SENSORS & set(sensors):
                continue
            by_type[p["type"]].append(
                Product(
                    aoi=aoi["number"],
                    aoi_name=aoi["name"],
                    name=p["downloadPath"].rsplit("/", 2)[-2],
                    acquired=max(datetime.fromisoformat(i["acquisitionTime"]) for i in p["images"]),
                    sensors=sensors,
                    url=p["downloadPath"],
                )
            )
        products += by_type["DEL"] or by_type["GRA"]
    return sorted(products, key=lambda p: (p.aoi, p.acquired))


def download(products: list[Product]) -> None:
    for p in products:
        if p.zip_path.exists() and zipfile.is_zipfile(p.zip_path):
            continue
        with requests.get(p.url, timeout=600, stream=True) as response:
            response.raise_for_status()
            with p.zip_path.open("wb") as f:
                for chunk in response.iter_content(1 << 20):
                    f.write(chunk)


def burnt_area(product: Product) -> BaseGeometry:
    """Unija poligona izgorelog (sloj observedEventA) u WGS84."""
    with zipfile.ZipFile(product.zip_path) as z:
        member = next(n for n in z.namelist() if re.search(r"_observedEventA_v\d+\.json$", n))
        frame = gpd.read_file(z.open(member))
    return unary_union(frame.to_crs("EPSG:4326").geometry.make_valid())


def polygonal(geometry: BaseGeometry) -> MultiPolygon:
    """Samo površinski delovi; make_valid ume da ostavi i linije i tačke."""
    parts = getattr(geometry, "geoms", [geometry])
    polygons = [
        g for part in parts for g in getattr(part, "geoms", [part]) if isinstance(g, Polygon)
    ]
    return MultiPolygon(polygons)


def compact(geometry: BaseGeometry) -> MultiPolygon:
    """Granica u meri Sentinel piksela: ivica ~10 m, 6 decimala, bez mrvica i sitnih rupa.

    Puna EMS granica ima stotine MB; za detektor je dovoljna ova.
    """
    simple = polygonal(make_valid(geometry.simplify(SIMPLIFY_DEG)))
    rounded = polygonal(set_precision(simple, COORD_GRID))
    parts = gpd.GeoSeries(list(rounded.geoms), crs="EPSG:4326")
    kept = parts[parts.to_crs(UTM_34N).area >= MIN_PART_M2]
    return polygonal(make_valid(MultiPolygon([without_small_holes(p) for p in kept])))


def without_small_holes(polygon: Polygon) -> Polygon:
    holes = gpd.GeoSeries([Polygon(r) for r in polygon.interiors], crs="EPSG:4326")
    if holes.empty:
        return polygon
    big = holes.to_crs(UTM_34N).area >= MIN_PART_M2
    return Polygon(
        polygon.exterior, [r for r, keep in zip(polygon.interiors, big, strict=True) if keep]
    )


def area_ha(geometry: BaseGeometry) -> float:
    return float(gpd.GeoSeries([geometry], crs="EPSG:4326").to_crs(UTM_34N).area.iloc[0]) / 1e4


def feature(
    case_id: str,
    geometry: BaseGeometry,
    start: date,
    end: date,
    place: str,
    source: str,
    notes: str,
) -> dict:
    geometry = compact(geometry)
    return {
        "type": "Feature",
        "geometry": mapping(geometry),
        "properties": {
            "id": case_id,
            "kind": "fire",
            "expected": "change",
            "event_start": start.isoformat(),
            "event_end": end.isoformat(),
            "area_ha": round(area_ha(geometry), 1),
            "place": place,
            "source": source,
            "geometry_source": "ems",
            "notes": notes,
        },
    }


def build(code: str) -> dict:
    act = activation(code)
    products = delineations(act)
    download(products)
    source = f"https://mapping.emergency.copernicus.eu/activations/{code}"
    reported = datetime.fromisoformat(act["eventTime"]).date()
    features = []
    for aoi in sorted({p.aoi for p in products}):
        series = [p for p in products if p.aoi == aoi]
        prefix = f"fire-{reported.year}-{code.lower()}-aoi{aoi:02d}"
        place = series[0].aoi_name
        start = reported - LEAD
        previous: BaseGeometry | None = None
        previous_day = start
        for p in series:
            current = burnt_area(p)
            day = p.acquired.date()
            growth = current if previous is None else current.difference(previous)
            if len(series) > 1 and area_ha(growth) >= MIN_INCREMENT_HA:
                features.append(
                    feature(
                        f"{prefix}-{p.name.lower().replace('_', '-')}",
                        growth,
                        previous_day,
                        day,
                        place,
                        source,
                        f"Prirast izgorelog do snimka {p.name} ({', '.join(p.sensors)}, "
                        f"{p.acquired:%Y-%m-%d %H:%M}).",
                    )
                )
            previous = current if previous is None else unary_union([previous, current])
            previous_day = day
        last = series[-1]
        features.append(
            feature(
                prefix,
                previous,
                start,
                last.acquired.date(),
                place,
                source,
                f"Konačna granica izgorelog iz {len(series)} EMS proizvoda; poslednji "
                f"{last.name} ({', '.join(last.sensors)}). Početak prozora je "
                f"{LEAD.days} dana pre prijavljenog događaja ({reported}).",
            )
        )
    return {"type": "FeatureCollection", "name": f"Copernicus EMS {code}", "features": features}


def main() -> None:
    code = sys.argv[1]
    collection = build(code)
    out = CASES_DIR / f"ems-{code.lower()}.geojson"
    out.write_text(json.dumps(collection, ensure_ascii=False) + "\n")
    for f in collection["features"]:
        p = f["properties"]
        print(f"{p['id']}: {p['area_ha']} ha, {p['event_start']} – {p['event_end']}")


if __name__ == "__main__":
    main()
