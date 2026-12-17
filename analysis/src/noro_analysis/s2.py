"""Sentinel-2 merenja po slučaju (NDVI i NBR) iz Statistical API-ja.

Za svaki spreman slučaj: najveći deo njegove granice (parcela je jedan kompaktan
poligon, a EMS prirasti imaju stotine rubnih komadića), u UTM 34N. Rezolucija je
10 m osim kad okvir prelazi 128×128 piksela; tada se ide na grublju mrežu, jer
cena raste sa brojem piksela okvira i sa brojem snimaka (~0,033 PU po snimku za
mali poligon, izmereno 12. 12. 2026).

Sirov odgovor se čuva po godini u `data/raw/statistics/s2/<case_id>/<godina>.json`,
pa ponovno pokretanje ne troši kvotu. Rezultat: `data/samples/s2.csv`.

    uv run python -m noro_analysis.s2            # svi spremni slučajevi
    uv run python -m noro_analysis.s2 ID [ID...]  # samo navedeni
"""

from __future__ import annotations

import json
import math
import sys
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import mapping
from shapely.geometry.base import BaseGeometry

from noro_analysis.cases import Case, Kind, load_cases
from noro_analysis.cdse import Client
from noro_analysis.sample import Sample, write_samples

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
RAW_DIR = DATA_DIR / "raw" / "statistics" / "s2"
SAMPLES = DATA_DIR / "samples" / "s2.csv"

UTM_34N = 32634
CRS_URL = f"http://www.opengis.net/def/crs/EPSG/0/{UTM_34N}"
RESOLUTIONS_M = (10, 20, 30, 60, 120)
MAX_BBOX_PIXELS = 128 * 128
# p2 i p5 su dodati posle prvog preuzimanja; keš bez njih se preuzima ponovo.
# Niski percentili hvataju promenu na manjem delu parcele (`noro_analysis.parcels`).
PERCENTILES = (2, 5, 10, 25, 50, 75, 90)
BASELINE_YEARS = 2  # osnovica: isto doba godine u prethodnim godinama
CACHE_DAYS = 30
STABLE_RANGE = (date(2023, 1, 1), date(2025, 12, 31))  # mirne šume: tri godine bez promene

# Ne maskiraju se: 2 tamna površina, 3 senka oblaka, 4 vegetacija, 5 golo tlo, 6 voda,
# 7 neklasifikovano. Zgarište i sveža seča često padaju u 2 ili 3; NDVI kao odnos
# kanala dobro podnosi senku. Maskiraju se 0 bez podataka, 1 zasićeno, 8–10 oblaci
# i cirus, 11 sneg.
EVALSCRIPT_VERSION = 1
EVALSCRIPT = """//VERSION=3
function setup() {
  return {
    input: [{bands: ["B04", "B08", "B8A", "B12", "SCL", "dataMask"]}],
    output: [
      {id: "index", bands: 2, sampleType: "FLOAT32"},
      {id: "scl", bands: 1, sampleType: "UINT8"},
      {id: "dataMask", bands: 1}
    ]
  };
}
const MASKED = [0, 1, 8, 9, 10, 11];
function evaluatePixel(s) {
  const valid = s.dataMask === 1 && !MASKED.includes(s.SCL);
  return {
    index: [(s.B08 - s.B04) / (s.B08 + s.B04), (s.B8A - s.B12) / (s.B8A + s.B12)],
    scl: [s.SCL],
    dataMask: [valid ? 1 : 0]
  };
}
"""
INDEX_BANDS = {"ndvi": "B0", "nbr": "B1"}
SCL_CLASSES = {"scl_dark": 2, "scl_shadow": 3, "scl_vegetation": 4, "scl_bare": 5, "scl_water": 6}

_to_utm = Transformer.from_crs(4326, UTM_34N, always_xy=True)


def target(case: Case) -> tuple[BaseGeometry, int]:
    """Najveći deo granice slučaja u UTM 34N i rezolucija (m) za njega."""
    assert case.geometry is not None
    geom = shapely.transform(
        case.geometry, lambda xy: np.column_stack(_to_utm.transform(xy[:, 0], xy[:, 1]))
    )
    largest = max(shapely.get_parts(geom), key=lambda p: p.area)
    minx, miny, maxx, maxy = largest.bounds
    for res in RESOLUTIONS_M:
        if (maxx - minx) * (maxy - miny) / res**2 <= MAX_BBOX_PIXELS:
            return largest, res
    return largest, RESOLUTIONS_M[-1]


def time_range(case: Case, today: date) -> tuple[date, date]:
    """Period merenja (uključivo): osnovica pre događaja i godina posle njega."""
    if case.kind == Kind.STABLE_FOREST:
        return STABLE_RANGE
    start = date(case.event_start.year - BASELINE_YEARS, 1, 1)
    end = min(date(case.event_end.year + 1, 12, 31), today)
    return start, end


def request_body(geom: BaseGeometry, res: int, start: date, end: date) -> dict:
    return {
        "input": {
            "bounds": {"geometry": mapping(geom), "properties": {"crs": CRS_URL}},
            "data": [{"type": "sentinel-2-l2a"}],
        },
        "aggregation": {
            "timeRange": {
                "from": f"{start.isoformat()}T00:00:00Z",
                "to": f"{(end + timedelta(days=1)).isoformat()}T00:00:00Z",
            },
            "aggregationInterval": {"of": "P1D"},
            "evalscript": EVALSCRIPT,
            "resx": res,
            "resy": res,
        },
        "calculations": {
            # Histogram indeksa za celu godinu API odbija ("calculation results are too
            # large"), pa se raspodela vidi samo kroz percentile.
            "index": {"statistics": {"default": {"percentiles": {"k": list(PERCENTILES)}}}},
            "scl": {"histograms": {"default": {"bins": list(range(13))}}},
        },
    }


def parse(response: dict, case_id: str, res: int, pixels: int) -> list[Sample]:
    """Statistical API odgovor u `Sample` zapise; dani sa greškom se preskaču.

    `sampleCount` broji piksele okvira, a pikseli van poligona su u `noDataCount`,
    pa se udeo validnih računa prema `pixels`, broju piksela samog poligona.
    """
    samples: list[Sample] = []
    for item in response["data"]:
        if "error" in item:
            continue
        acquired = date.fromisoformat(item["interval"]["from"][:10])
        bands = item["outputs"]["index"]["bands"]
        valid = bands["B0"]["stats"]["sampleCount"] - bands["B0"]["stats"]["noDataCount"]
        histogram = item["outputs"]["scl"]["bands"]["B0"]["histogram"]["bins"]
        counts = {int(b["lowEdge"]): b["count"] for b in histogram}
        scl = {
            name: counts.get(cls, 0) / valid if valid else math.nan
            for name, cls in SCL_CLASSES.items()
        }
        for index, band in INDEX_BANDS.items():
            stats = bands[band]["stats"]
            pct = stats.get("percentiles", {})
            samples.append(
                Sample(
                    case_id=case_id,
                    sensor="s2",
                    acquired=acquired,
                    index=index,
                    mean=float(stats["mean"]),
                    std=float(stats["stDev"]),
                    **{f"p{k}": float(pct.get(f"{k}.0", math.nan)) for k in PERCENTILES},
                    pixels=pixels,
                    valid_fraction=min(1.0, valid / pixels),
                    resolution_m=res,
                    **scl,
                )
            )
    return samples


def has_percentiles(response: dict) -> bool:
    """Odgovor ima sve `PERCENTILES` (stariji keš nema p2 i p5)."""
    for item in response.get("data", []):
        if "error" not in item:
            pct = item["outputs"]["index"]["bands"]["B0"]["stats"].get("percentiles", {})
            return all(f"{k}.0" in pct for k in PERCENTILES)
    return True


def cache_valid(cached: dict | None, key: dict) -> bool:
    """Keš važi za isti zahtev. Tekuća godina ide "do danas", pa se kraj pomera svaki
    dan; keš sa ranijim krajem važi dok nije stariji od `CACHE_DAYS` (bez toga bi
    svako pokretanje narednog dana ponovo plaćalo celu godinu). Keš bez svih
    percentila ne važi."""
    if not cached or not has_percentiles(cached["response"]):
        return False
    old = cached["request"]
    if old == key:
        return True
    same = {k: v for k, v in old.items() if k != "to"} == {
        k: v for k, v in key.items() if k != "to"
    }
    lag = date.fromisoformat(key["to"]) - date.fromisoformat(old["to"])
    return same and timedelta(0) <= lag <= timedelta(days=CACHE_DAYS)


def fetch(client: Client, case: Case, today: date) -> list[Sample]:
    """Merenja za slučaj, po godinama; godina iz keša se ne traži ponovo."""
    geom, res = target(case)
    start, end = time_range(case, today)
    samples: list[Sample] = []
    for year in range(start.year, end.year + 1):
        chunk_start = max(start, date(year, 1, 1))
        chunk_end = min(end, date(year, 12, 31))
        key = {
            "from": chunk_start.isoformat(),
            "to": chunk_end.isoformat(),
            "resolution_m": res,
            "evalscript_version": EVALSCRIPT_VERSION,
        }
        path = RAW_DIR / case.id / f"{year}.json"
        cached = json.loads(path.read_text()) if path.exists() else None
        if cache_valid(cached, key):
            response = cached["response"]
        else:
            response = client.statistics(request_body(geom, res, chunk_start, chunk_end))
            errors = [i for i in response.get("data", []) if "error" in i]
            if errors:
                print(f"  {case.id} {year}: {len(errors)} dana sa greškom, ne čuvam u kešu")
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(json.dumps({"request": key, "response": response}))
        samples.extend(parse(response, case.id, res, max(1, round(geom.area / res**2))))
    return samples


def main(ids: list[str]) -> None:
    cases = [c for c in load_cases() if c.ready and (not ids or c.id in ids)]
    client = Client()
    today = date.today()
    samples: list[Sample] = []
    for n, case in enumerate(cases, 1):
        samples.extend(fetch(client, case, today))
        print(f"{n}/{len(cases)} {case.id}: ukupno {client.pu_spent:.1f} PU u ovom pokretanju")
    path = SAMPLES if not ids else SAMPLES.with_name("s2-partial.csv")
    write_samples(samples, path)
    print(f"{len(samples)} merenja u {path}")


if __name__ == "__main__":
    main(sys.argv[1:])
