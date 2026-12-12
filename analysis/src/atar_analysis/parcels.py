"""Parcele veće od promene: Hansen gubitak šume sa okolnom šumom oko njega.

U `hansen-sample.geojson` granica slučaja je tačno granica gubitka, pa se promena vidi
na celom poligonu. Vlasnik prati parcelu, a seča često zauzme samo deo nje. Zato se
oko svakog gubitka pravi parcela u kojoj on zauzima `FRACTIONS` površine:

- Parcela je krug (bafer) oko gubitka, bez piksela sa gubitkom iz godina koje se mere
  (dve godine pre gubitka do godine posle). Tako se promena na parceli zna tačno: to je
  samo gubitak iz slučaja, a ne i susedna seča iz druge godine.
- Parcela se ne pravi kad je veća od `MAX_PARCEL_HA` (paketi idu do 50 ha), kad je
  okolina pretežno bez šume, ili kad je gubitak okružen gubitkom iz susednih godina
  pa parcela ne može da naraste do traženog udela. Zato su ovde češće usamljene seče
  usred šume.
- Mirne šume: kvadrat od `STABLE_SIDE_M` oko istog središta. Hansen uzorak je birao
  mesta bez gubitka i ~250 m oko kvadrata od 200 m, pa ni veći kvadrat nema gubitka
  (ovde se ponovo proverava).

Rezultat: `cases/hansen-parcels.geojson`.

    uv run python -m atar_analysis.parcels
"""

from __future__ import annotations

import json

import geopandas as gpd
import numpy as np
import rasterio
import shapely
from rasterio.features import geometry_mask, shapes
from rasterio.merge import merge
from rasterio.windows import from_bounds
from shapely.geometry import box, mapping, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

from atar_analysis.cases import CASES_DIR, Case, Expected, Kind, load_cases
from atar_analysis.hansen import TILES, UTM_34N, local_tile, treecover

FRACTIONS = (0.3, 0.1)
FRACTION_TOLERANCE = 0.025
MAX_PARCEL_HA = 60.0
MIN_RING_TREECOVER = 30  # okolina mora biti šuma (krošnja 2000. u %), a ne njiva
STABLE_SIDE_M = 600
YEARS_BEFORE, YEARS_AFTER = 2, 1  # godine gubitka koje se mere oko slučaja (kao s2.time_range)
SOURCE = "hansen-sample.geojson"


def to_utm(geom: BaseGeometry) -> BaseGeometry:
    return gpd.GeoSeries([geom], crs="EPSG:4326").to_crs(UTM_34N).iloc[0]


def to_wgs84(geom: BaseGeometry) -> BaseGeometry:
    return gpd.GeoSeries([geom], crs=UTM_34N).to_crs("EPSG:4326").iloc[0]


def loss_window(bounds: tuple[float, float, float, float]) -> tuple[np.ndarray, object]:
    """Hansen `lossyear` oko datog okvira (stepeni), iz lokalnih pločica."""
    sources = [rasterio.open(local_tile("lossyear", t)) for t in TILES.values()]
    try:
        data, transform = merge(sources, bounds=bounds)
    finally:
        for s in sources:
            s.close()
    return data[0], transform


def other_loss(case: Case, bounds) -> BaseGeometry:
    """Gubitak u merenim godinama oko slučaja, osim samog slučaja (UTM, sa 10 m rezerve)."""
    loss, transform = loss_window(bounds)
    year = case.event_start.year
    years = (loss >= year - YEARS_BEFORE - 2000) & (loss <= year + YEARS_AFTER - 2000)
    mask = years.astype("uint8")
    parts = [shape(g) for g, v in shapes(mask, mask, transform=transform) if v]
    if not parts:
        return shapely.Polygon()
    union = to_utm(unary_union(parts)).buffer(10)
    return union.difference(to_utm(case.geometry).buffer(1))


def parcel_around(case: Case, fraction: float) -> tuple[BaseGeometry, float] | None:
    """Parcela (UTM) u kojoj promena zauzima `fraction` površine, i stvarni udeo."""
    change = to_utm(case.geometry)
    target = change.area / fraction
    if target / 1e4 > MAX_PARCEL_HA:
        return None
    reach = 3 * np.sqrt(target / np.pi)
    lon_lat = to_wgs84(change.buffer(reach)).bounds
    excluded = other_loss(case, lon_lat)

    def parcel(distance: float) -> BaseGeometry:
        geom = change.buffer(distance).difference(excluded)
        # Od delova ostaje onaj sa promenom; rupe ostaju (parcela bez susedne seče).
        return max(shapely.get_parts(geom), key=lambda p: p.intersection(change).area)

    low, high = 0.0, reach
    for _ in range(40):
        mid = (low + high) / 2
        if parcel(mid).area < target:
            low = mid
        else:
            high = mid
    geom = parcel(high)
    return geom, change.intersection(geom).area / geom.area


def stable_parcel(case: Case) -> BaseGeometry | None:
    """Veći kvadrat oko mirne šume (UTM); None ako u njemu ima gubitka."""
    center = to_utm(case.geometry).centroid
    half = STABLE_SIDE_M / 2
    square = box(center.x - half, center.y - half, center.x + half, center.y + half)
    loss, transform = loss_window(to_wgs84(square).bounds)
    inside = geometry_mask(
        [to_wgs84(square)], out_shape=loss.shape, transform=transform, invert=True
    )
    return None if (loss[inside] > 0).any() else square


def feature(case: Case, geom: BaseGeometry, case_id: str, fraction: float | None, notes: str):
    wgs = to_wgs84(geom).buffer(0)  # prevođenje u stepene ume da napravi samopresek
    return {
        "type": "Feature",
        "geometry": mapping(wgs),
        "properties": {
            "id": case_id,
            "kind": case.kind.value,
            "expected": case.expected.value,
            "event_start": case.event_start.isoformat(),
            "event_end": case.event_end.isoformat(),
            "area_ha": round(geom.area / 1e4, 2),
            "place": case.place,
            "source": case.source,
            "geometry_source": case.geometry_source.value,
            "parent": case.id,
            "change_fraction": None if fraction is None else round(fraction, 3),
            "notes": notes,
        },
    }


def main() -> None:
    cases = [c for c in load_cases() if c.ready and c.geometry_source.value == "hansen"]
    cases = [c for c in cases if not c.parent]
    features = []
    for case in cases:
        if case.kind == Kind.STABLE_FOREST:
            geom = stable_parcel(case)
            if geom is None:
                print(f"{case.id}: gubitak u većem kvadratu, preskačem")
                continue
            cover = treecover(to_wgs84(geom))
            notes = (
                f"Mirna šuma {case.id} proširena na kvadrat od {STABLE_SIDE_M} m, "
                f"bez gubitka 2001–2025; prosečna krošnja 2000. {cover.mean():.0f}%."
            )
            features.append(feature(case, geom, f"{case.id}-{STABLE_SIDE_M}m", None, notes))
            continue
        assert case.expected == Expected.CHANGE
        for fraction in FRACTIONS:
            made = parcel_around(case, fraction)
            if made is None:
                continue
            geom, actual = made
            case_id = f"{case.id}-p{round(fraction * 100)}"
            if abs(actual - fraction) > FRACTION_TOLERANCE or geom.area / 1e4 > MAX_PARCEL_HA:
                print(f"{case_id}: okružen gubitkom iz susednih godina ({actual:.0%}), preskačem")
                continue
            if to_wgs84(geom).buffer(0).geom_type != "Polygon":
                print(f"{case_id}: parcela se u stepenima deli na delove, preskačem")
                continue
            ring = to_wgs84(geom.difference(to_utm(case.geometry)))
            cover = treecover(ring)
            if cover.mean() < MIN_RING_TREECOVER:
                print(f"{case_id}: okolina bez šume ({cover.mean():.0f}%), preskačem")
                continue
            notes = (
                f"Gubitak {case.id} ({case.area_ha} ha) sa okolinom: zauzima {actual:.0%} "
                f"parcele. Bez gubitka iz {case.event_start.year - YEARS_BEFORE}–"
                f"{case.event_start.year + YEARS_AFTER} u okolini; prosečna krošnja "
                f"okoline 2000. {cover.mean():.0f}%."
            )
            features.append(feature(case, geom, case_id, actual, notes))
            print(f"{case_id}: {geom.area / 1e4:.2f} ha, promena {actual:.0%}")
    collection = {
        "type": "FeatureCollection",
        "name": f"Parcele veće od promene, iz {SOURCE}",
        "features": features,
    }
    out = CASES_DIR / "hansen-parcels.geojson"
    out.write_text(json.dumps(collection, ensure_ascii=False, indent=1) + "\n")
    print(f"{len(features)} parcela u {out}")


if __name__ == "__main__":
    main()
