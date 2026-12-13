"""Uzorak gubitaka šume i mirnih šuma iz Hansen Global Forest Change (v1.13, Landsat 30 m).

`lossyear` daje godinu gubitka šume za svaki piksel (1 = 2001 ... 25 = 2025), a
`treecover2000` gustinu krošnji iz 2000. Iz toga pravimo:

- gubitke šume po razredima veličine iz plana (0,1–0,3, 0,3–1, 1–5, 5+ ha), od 2018.
  nadalje, kad postoje i Sentinel-1 i Sentinel-2 L2A. Prozor je kalendarska godina
  gubitka; Hansen ne daje dan, pa ovi slučajevi mere da li detektor vidi promenu,
  ne koliko kasni.
- mirne šume: kvadrati guste šume bez ijednog piksela gubitka u njima i oko njih.

`lossyear` se preuzima ceo (dve pločice, ~85 MB). `treecover2000` ima ~800 MB, pa se
sa servera čitaju samo isečci oko izabranih mesta. Uzorak je ponovljiv (stalno seme).

Pokretanje:
    uv run python -m noro_analysis.hansen
"""

from __future__ import annotations

import json
import os
from collections.abc import Iterator
from datetime import date
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from rasterio.features import geometry_mask, shapes
from rasterio.merge import merge
from rasterio.transform import xy
from rasterio.windows import from_bounds
from scipy import ndimage
from shapely.geometry import box, mapping, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

from noro_analysis.cases import CASES_DIR

RAW_DIR = Path(__file__).resolve().parents[2] / "data" / "raw" / "hansen"
VERSION = "GFC-2025-v1.13"
BASE_URL = f"https://storage.googleapis.com/earthenginepartners-hansen/{VERSION}/"
TILES = {10: "50N_010E", 20: "50N_020E"}  # zapadna granica pločice → naziv
SERBIA = RAW_DIR / "serbia.geojson"  # geoBoundaries gbOpen SRB ADM0 (CC BY 4.0)
UTM_34N = "EPSG:32634"

FIRST_YEAR = 2018
LAST_YEAR = 2025
SIZE_CLASSES_HA = ((0.1, 0.3), (0.3, 1.0), (1.0, 5.0), (5.0, 500.0))
PER_CLASS = 10
MIN_TREECOVER = 50  # prosečna krošnja 2000. (%) da bi gubitak bio u šumi, a ne u voćnjaku
STABLE_COUNT = 20
STABLE_SIDE_M = 200  # kvadrat od 4 ha
STABLE_TREECOVER = 70
STABLE_BUFFER_PX = 10  # bez gubitka ni ~250 m oko kvadrata
STABLE_SPACING_M = 20_000
PIXEL_HA = 0.0556  # piksel od 0,00025° na ~44° severne širine
SEED = 20261212

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif")


def local_tile(layer: str, tile: str) -> Path:
    return RAW_DIR / f"Hansen_{VERSION}_{layer}_{tile}.tif"


def remote_tile(layer: str, tile: str) -> str:
    return f"/vsicurl/{BASE_URL}Hansen_{VERSION}_{layer}_{tile}.tif"


def area_ha(geom: BaseGeometry) -> float:
    return float(gpd.GeoSeries([geom], crs="EPSG:4326").to_crs(UTM_34N).area.iloc[0]) / 1e4


def treecover(geom: BaseGeometry) -> np.ndarray:
    """Krošnja 2000. (%) za piksele unutar geometrije, čitano sa servera."""
    tile = TILES[10 if geom.centroid.x < 20 else 20]
    with rasterio.open(remote_tile("treecover2000", tile)) as src:
        window = from_bounds(*geom.bounds, transform=src.transform).round_offsets().round_lengths()
        data = src.read(1, window=window, boundless=True, fill_value=0)
        transform = src.window_transform(window)
    inside = geometry_mask(
        [geom], out_shape=data.shape, transform=transform, invert=True, all_touched=True
    )
    return data[inside]


def case(case_id: str, kind: str, expected: str, geom, start: date, end: date, notes: str) -> dict:
    return {
        "type": "Feature",
        "geometry": mapping(geom),
        "properties": {
            "id": case_id,
            "kind": kind,
            "expected": expected,
            "event_start": start.isoformat(),
            "event_end": end.isoformat(),
            "area_ha": round(area_ha(geom), 2),
            "place": "",
            "source": BASE_URL,
            "geometry_source": "hansen",
            "notes": notes,
        },
    }


def size_class(ha: float) -> tuple[float, float] | None:
    return next(((lo, hi) for lo, hi in SIZE_CLASSES_HA if lo <= ha < hi), None)


def patches(loss, transform, inside, year: int, rng) -> Iterator[BaseGeometry]:
    """Povezane grupe piksela gubitka iz date godine, nasumičnim redom."""
    labels, count = ndimage.label((loss == year - 2000) & inside, structure=np.ones((3, 3)))
    if count == 0:
        return
    pixels = np.bincount(labels.ravel())
    slices = ndimage.find_objects(labels)
    candidates = [int(c) for c in np.flatnonzero(pixels >= 2) if c != 0]
    rng.shuffle(candidates)
    for label in candidates:
        # Gruba površina iz broja piksela: premale grupe se preskaču bez računanja oblika.
        if pixels[label] * PIXEL_HA < 0.8 * SIZE_CLASSES_HA[0][0]:
            continue
        sl = slices[label - 1]
        sub = (labels[sl] == label).astype("uint8")
        sub_transform = transform * transform.translation(sl[1].start, sl[0].start)
        yield unary_union([shape(g) for g, _ in shapes(sub, sub, transform=sub_transform)])


def loss_cases(loss, transform, inside, rng) -> list[dict]:
    years = range(FIRST_YEAR, LAST_YEAR + 1)
    per_year = -(-PER_CLASS // len(years))  # ravnomerno po godinama
    found: dict[tuple[float, float], list] = {c: [] for c in SIZE_CLASSES_HA}
    for year in years:
        taken = {c: 0 for c in SIZE_CLASSES_HA}
        for geom in patches(loss, transform, inside, year, rng):
            if all(v >= per_year for v in taken.values()):
                break
            cls = size_class(area_ha(geom))
            if cls is None or taken[cls] >= per_year:
                continue
            cover = treecover(geom)
            if cover.size == 0 or cover.mean() < MIN_TREECOVER:
                continue
            taken[cls] += 1
            found[cls].append((year, geom, float(cover.mean())))
    features = []
    for (lo, hi), items in found.items():
        rng.shuffle(items)
        for i, (year, geom, cover) in enumerate(sorted(items[:PER_CLASS], key=lambda t: t[0]), 1):
            features.append(
                case(
                    f"loss-{year}-{lo:g}-{hi:g}ha-{i:02d}".replace(".", "_"),
                    "forest_loss",
                    "change",
                    geom,
                    date(year, 1, 1),
                    date(year, 12, 31),
                    f"Hansen: gubitak šume u {year}, prosečna krošnja 2000. {cover:.0f}%. "
                    "Uzrok nepoznat (seča, požar, vetrolom, topole). Gubitak sa kraja godine "
                    "Hansen ponekad beleži tek sledeće godine.",
                )
            )
    return features


def stable_cases(loss, transform, inside, rng) -> list[dict]:
    no_loss = ~ndimage.binary_dilation(loss > 0, iterations=STABLE_BUFFER_PX) & inside
    rows, cols = np.nonzero(no_loss)
    features, centers = [], []
    for i in rng.permutation(len(rows)):
        if len(features) >= STABLE_COUNT:
            break
        lon, lat = xy(transform, rows[i], cols[i])
        point = gpd.GeoSeries(gpd.points_from_xy([lon], [lat]), crs="EPSG:4326").to_crs(UTM_34N)
        x, y = point.x.iloc[0], point.y.iloc[0]
        if any(np.hypot(x - cx, y - cy) < STABLE_SPACING_M for cx, cy in centers):
            continue
        half = STABLE_SIDE_M / 2
        square = (
            gpd.GeoSeries([box(x - half, y - half, x + half, y + half)], crs=UTM_34N)
            .to_crs("EPSG:4326")
            .iloc[0]
        )
        window = from_bounds(*square.bounds, transform=transform).round_offsets().round_lengths()
        r, c = int(window.row_off), int(window.col_off)
        if not no_loss[r : r + int(window.height), c : c + int(window.width)].all():
            continue
        cover = treecover(square)
        if cover.size == 0 or cover.min() < MIN_TREECOVER or cover.mean() < STABLE_TREECOVER:
            continue
        centers.append((x, y))
        features.append(
            case(
                f"stable-forest-{len(features) + 1:02d}",
                "stable_forest",
                "no_change",
                square,
                date(FIRST_YEAR, 1, 1),
                date(LAST_YEAR, 12, 31),
                f"Hansen: prosečna krošnja 2000. {cover.mean():.0f}%, bez gubitka 2001–2025 "
                f"u kvadratu i ~{STABLE_BUFFER_PX * 25} m oko njega. Svako upozorenje je lažno.",
            )
        )
    return features


def main() -> None:
    border = gpd.read_file(SERBIA).to_crs("EPSG:4326").geometry
    sources = [rasterio.open(local_tile("lossyear", t)) for t in TILES.values()]
    try:
        stacked, transform = merge(sources, bounds=tuple(border.total_bounds))
    finally:
        for s in sources:
            s.close()
    loss = stacked[0]
    inside = geometry_mask(border, out_shape=loss.shape, transform=transform, invert=True)
    rng = np.random.default_rng(SEED)
    features = loss_cases(loss, transform, inside, rng) + stable_cases(loss, transform, inside, rng)
    collection = {
        "type": "FeatureCollection",
        "name": f"Hansen {VERSION}, uzorak",
        "features": features,
    }
    out = CASES_DIR / "hansen-sample.geojson"
    out.write_text(json.dumps(collection, ensure_ascii=False, indent=1) + "\n")
    for f in features:
        print(f"{f['properties']['id']}: {f['properties']['area_ha']} ha")


if __name__ == "__main__":
    main()
