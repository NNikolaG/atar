"""Merenja i očekivana upozorenja za proveru da Go detektor (`api/alerts`) radi isto.

    uv run python -m noro_analysis.parity <folder> [id ...]

Piše `<folder>/samples.csv` (kolone koje detektor čita) i `<folder>/expected.json`
(upozorenja iz `detect_parcel`). Bez id-jeva izvozi sve slučajeve faze 0.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from noro_analysis.cases import load_cases
from noro_analysis.detector import detect_parcel
from noro_analysis.evaluate import load_samples

COLUMNS = [
    "case_id",
    "sensor",
    "acquired",
    "index",
    "p5",
    "p10",
    "p50",
    "valid_fraction",
    "scl_shadow",
]


def export(out: Path, ids: list[str]) -> None:
    ready = {c.id for c in load_cases() if c.ready}
    samples = load_samples()
    samples = samples[samples["case_id"].isin(ids or ready)]
    expected = {
        case_id: [
            {
                "first_seen": a.first_seen.isoformat(),
                "confirmed": a.confirmed.isoformat(),
                "sensors": list(a.sensors),
                "drops": a.drops,
            }
            for a in detect_parcel(group)
        ]
        for case_id, group in samples.groupby("case_id")
    }
    out.mkdir(parents=True, exist_ok=True)
    samples[COLUMNS].to_csv(out / "samples.csv", index=False)
    (out / "expected.json").write_text(json.dumps(expected, indent=1, sort_keys=True))
    print(f"{len(expected)} slučajeva, {len(samples)} merenja u {out}")


if __name__ == "__main__":
    export(Path(sys.argv[1]), sys.argv[2:])
