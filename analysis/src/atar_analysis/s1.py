"""Sentinel-1 merenja po slučaju (VV i VH u dB) iz Statistical API-ja.

Radar vidi kroz oblake i ne zavisi od lišća, pa je za zimu, kad optika ćuti.
Geometrija, rezolucija i period su isti kao za Sentinel-2 (`atar_analysis.s2`).

- Povratno rasejanje je gamma0 sa korekcijom terena (`GAMMA0_TERRAIN`, Copernicus DEM
  30 m): šume su uglavnom na padinama, a bez korekcije padina okrenuta satelitu
  izgleda svetlije.
- Uzlazni i silazni prolaz gledaju pod različitim uglom, pa su posebne serije
  (`sensor` je `s1-asc` ili `s1-desc`) sa posebnom osnovicom.
- Speckle filter nije potreban: statistika je ionako prosek preko poligona.

Cena (izmereno 12. 12. 2026, Gabrovnica na 20 m): ~0,08 PU po snimku sa korekcijom
terena, ~0,063 samo sa ortorektifikacijom.

    uv run python -m atar_analysis.s1            # svi spremni slučajevi
    uv run python -m atar_analysis.s1 ID [ID...]  # samo navedeni
"""

from __future__ import annotations

import json
import math
import sys
from datetime import date

from atar_analysis.cases import Case, load_cases
from atar_analysis.cdse import Client
from atar_analysis.s2 import DATA_DIR, PERCENTILES, request_body, target, time_range
from atar_analysis.sample import Sample, write_samples

RAW_DIR = DATA_DIR / "raw" / "statistics" / "s1"
SAMPLES = DATA_DIR / "samples" / "s1.csv"
ORBITS = {"ASCENDING": "s1-asc", "DESCENDING": "s1-desc"}

EVALSCRIPT_VERSION = 1
EVALSCRIPT = """//VERSION=3
function setup() {
  return {
    input: [{bands: ["VV", "VH", "dataMask"]}],
    output: [
      {id: "db", bands: 2, sampleType: "FLOAT32"},
      {id: "dataMask", bands: 1}
    ]
  };
}
function db(x) { return 10 * Math.log(x) / Math.LN10; }
function evaluatePixel(s) {
  const valid = s.dataMask === 1 && s.VV > 0 && s.VH > 0;
  return {db: [db(s.VV), db(s.VH)], dataMask: [valid ? 1 : 0]};
}
"""
INDEX_BANDS = {"vv": "B0", "vh": "B1"}


def s1_request_body(geom, res: int, start: date, end: date, orbit: str) -> dict:
    body = request_body(geom, res, start, end)
    body["input"]["data"] = [
        {
            "type": "sentinel-1-grd",
            "dataFilter": {
                "acquisitionMode": "IW",
                "polarization": "DV",
                "resolution": "HIGH",
                "orbitDirection": orbit,
            },
            "processing": {
                "orthorectify": True,
                "backCoeff": "GAMMA0_TERRAIN",
                "demInstance": "COPERNICUS_30",
            },
        }
    ]
    body["aggregation"]["evalscript"] = EVALSCRIPT
    body["calculations"] = {
        "db": {
            "statistics": {"default": {"percentiles": {"k": list(PERCENTILES)}}},
            "histograms": {"default": {"binWidth": 0.5, "lowEdge": -35.0, "highEdge": 5.0}},
        }
    }
    return body


def parse(response: dict, case_id: str, sensor: str, res: int, pixels: int) -> list[Sample]:
    """Statistical API odgovor u `Sample` zapise; dani sa greškom se preskaču."""
    samples: list[Sample] = []
    for item in response["data"]:
        if "error" in item:
            continue
        acquired = date.fromisoformat(item["interval"]["from"][:10])
        bands = item["outputs"]["db"]["bands"]
        for index, band in INDEX_BANDS.items():
            stats = bands[band]["stats"]
            valid = stats["sampleCount"] - stats["noDataCount"]
            pct = stats.get("percentiles", {})
            samples.append(
                Sample(
                    case_id=case_id,
                    sensor=sensor,
                    acquired=acquired,
                    index=index,
                    mean=float(stats["mean"]),
                    std=float(stats["stDev"]),
                    **{f"p{k}": float(pct.get(f"{k}.0", math.nan)) for k in PERCENTILES},
                    pixels=pixels,
                    valid_fraction=min(1.0, valid / pixels),
                    resolution_m=res,
                )
            )
    return samples


def fetch(client: Client, case: Case, today: date) -> list[Sample]:
    """Merenja za slučaj, po prolazu i godini; ono što je u kešu se ne traži ponovo."""
    geom, res = target(case)
    start, end = time_range(case, today)
    pixels = max(1, round(geom.area / res**2))
    samples: list[Sample] = []
    for orbit, sensor in ORBITS.items():
        for year in range(start.year, end.year + 1):
            chunk_start = max(start, date(year, 1, 1))
            chunk_end = min(end, date(year, 12, 31))
            key = {
                "from": chunk_start.isoformat(),
                "to": chunk_end.isoformat(),
                "resolution_m": res,
                "orbit": orbit,
                "evalscript_version": EVALSCRIPT_VERSION,
            }
            path = RAW_DIR / case.id / f"{sensor}-{year}.json"
            cached = json.loads(path.read_text()) if path.exists() else None
            if cached and cached["request"] == key:
                response = cached["response"]
            else:
                body = s1_request_body(geom, res, chunk_start, chunk_end, orbit)
                response = client.statistics(body)
                errors = [i for i in response.get("data", []) if "error" in i]
                if errors:
                    print(f"  {case.id} {sensor} {year}: {len(errors)} dana sa greškom, bez keša")
                else:
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text(json.dumps({"request": key, "response": response}))
            samples.extend(parse(response, case.id, sensor, res, pixels))
    return samples


def main(ids: list[str]) -> None:
    cases = [c for c in load_cases() if c.ready and (not ids or c.id in ids)]
    client = Client()
    today = date.today()
    samples: list[Sample] = []
    for n, case in enumerate(cases, 1):
        samples.extend(fetch(client, case, today))
        print(f"{n}/{len(cases)} {case.id}: ukupno {client.pu_spent:.1f} PU u ovom pokretanju")
    path = SAMPLES if not ids else SAMPLES.with_name("s1-partial.csv")
    write_samples(samples, path)
    print(f"{len(samples)} merenja u {path}")


if __name__ == "__main__":
    main(sys.argv[1:])
