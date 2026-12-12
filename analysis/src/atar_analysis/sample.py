"""`Sample`: jedno merenje indeksa nad poligonom na jednom snimku.

Oblik prati `docs/api-arhitektura.md` (parcela, senzor, scena, vreme, indeks, srednja
vrednost, percentili, udeo validnih piksela, udeo oblaka); ovde je "parcela" slučaj.
Detektor i ocena rade samo sa ovim oblikom, bez obzira odakle je merenje došlo.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, fields
from datetime import date
from pathlib import Path

import pandas as pd


@dataclass(frozen=True)
class Sample:
    case_id: str
    sensor: str  # "s2" ili "s1"
    acquired: date  # dan snimka (Statistical API daje dan, ne tačno vreme)
    index: str  # "ndvi", "nbr", "vv", "vh"
    mean: float  # NaN kad nema validnih piksela
    std: float
    p2: float  # NaN u kešu preuzetom pre nego što su dodati (vidi `s2.PERCENTILES`)
    p5: float
    p10: float
    p25: float
    p50: float
    p75: float
    p90: float
    pixels: int  # pikseli poligona
    valid_fraction: float  # udeo piksela sa podacima i bez oblaka/snega
    resolution_m: int
    # Sentinel-2 SCL klase među validnim pikselima (udeo); tamna površina i senka
    # su često zgarište ili sveža seča, pa se ne maskiraju.
    scl_dark: float = float("nan")
    scl_shadow: float = float("nan")
    scl_vegetation: float = float("nan")
    scl_bare: float = float("nan")
    scl_water: float = float("nan")


def write_samples(samples: list[Sample], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame([asdict(s) for s in samples], columns=[f.name for f in fields(Sample)]).to_csv(
        path, index=False
    )


def read_samples(path: Path) -> pd.DataFrame:
    return pd.read_csv(path, parse_dates=["acquired"])
