"""Ocena detektora na poznatim slučajevima.

Za slučaj sa promenom upozorenje je pogodak ako je potvrđeno u prozoru događaja ili
najkasnije `grace` dana posle njega. Hansen zna samo godinu gubitka, pa mu je rok duži:
seča iz zime se u optici vidi tek kad olista okolna šuma. Svako upozorenje pre prozora
je lažno, kao i svako upozorenje na mirnoj šumi.

Lažna upozorenja se broje po godini nadzora: vreme od prvog snimka sa osnovicom do
početka prozora (slučaj sa promenom) ili do kraja serije (mirna šuma).

Pokretanje: `uv run python -m noro_analysis.evaluate`
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta

import pandas as pd

from noro_analysis import s1, s2
from noro_analysis.cases import Case, Expected, GeometrySource, load_cases
from noro_analysis.detector import OPTICAL, PARTIAL, RADAR, Alert, detect_parcel
from noro_analysis.sample import read_samples

GRACE_DAYS = {GeometrySource.EMS: 60, GeometrySource.HANSEN: 183}
Detector = Callable[[pd.DataFrame], list[Alert]]
SIZE_CLASSES = ((0.0, 0.3, "0,1–0,3 ha"), (0.3, 1.0, "0,3–1 ha"), (1.0, 5.0, "1–5 ha"))


@dataclass(frozen=True)
class Outcome:
    case: Case
    hit: Alert | None  # prvo upozorenje u prozoru
    false_alerts: int
    watched_years: float  # godine nadzora u kojima je lažno upozorenje moguće

    @property
    def delay_days(self) -> int | None:
        """Od kraja prozora (kad je promena sigurno postojala) do upozorenja."""
        return (self.hit.confirmed - self.case.event_end).days if self.hit else None


def group(case: Case) -> str:
    """Grupa u izveštaju: razred veličine promene, a za parcele i udeo promene u njoj."""
    if case.expected == Expected.NO_CHANGE:
        return "mirna šuma, veća parcela" if case.parent else "mirna šuma"
    if case.parent and case.change_fraction is not None:
        return f"seča na {round(case.change_fraction * 10) * 10}% parcele"
    return size_class(case)


def size_class(case: Case) -> str:
    if case.geometry_source == GeometrySource.EMS:
        return "požar"
    for low, high, label in SIZE_CLASSES:
        if low <= (case.area_ha or 0) < high:
            return label
    return "5+ ha"


def outcome(case: Case, samples: pd.DataFrame, detector: Detector) -> Outcome:
    alerts = detector(samples)
    # Osnovica je iz prethodnih godina, pa prve godine serije upozorenja nema.
    first = min(samples["acquired"]) + timedelta(days=365)
    last = max(samples["acquired"])
    if case.expected == Expected.CHANGE:
        end = case.event_end + timedelta(days=GRACE_DAYS.get(case.geometry_source, 60))
        hit = next((a for a in alerts if case.event_start <= a.confirmed <= end), None)
        false = [a for a in alerts if a.confirmed < case.event_start]
        watched_until = case.event_start
    else:
        hit, false = None, alerts
        watched_until = last
    watched = max(0.0, (watched_until - first).days / 365.25)
    return Outcome(case, hit, len(false), watched)


def evaluate(
    cases: list[Case], samples: pd.DataFrame, detector: Detector = detect_parcel
) -> list[Outcome]:
    groups = dict(tuple(samples.groupby("case_id")))
    return [outcome(c, groups[c.id], detector) for c in cases if c.id in groups]


def summary(outcomes: list[Outcome]) -> pd.DataFrame:
    """Po grupi: broj slučajeva, pogođeno, medijana kašnjenja, lažna upozorenja po godini."""
    rows = []
    for o in outcomes:
        rows.append(
            {
                "group": group(o.case),
                "hit": o.hit is not None,
                "delay": o.delay_days,
                "false": o.false_alerts,
                "years": o.watched_years,
            }
        )
    frame = pd.DataFrame(rows)
    return frame.groupby("group", sort=False).agg(
        cases=("hit", "size"),
        hits=("hit", "sum"),
        delay_median=("delay", "median"),
        false_alerts=("false", "sum"),
        watched_years=("years", "sum"),
    )


def load_samples() -> pd.DataFrame:
    """Sva merenja: Sentinel-2 i, ako je preuzet, Sentinel-1."""
    paths = [p for p in (s2.SAMPLES, s1.SAMPLES) if p.exists()]
    samples = pd.concat([read_samples(p) for p in paths], ignore_index=True)
    samples["acquired"] = samples["acquired"].dt.date
    return samples


def main() -> None:
    cases = [c for c in load_cases() if c.ready]
    samples = load_samples()
    outcomes = evaluate(cases, samples)
    print(f"optika: {OPTICAL}\ndeo parcele: {PARTIAL}\nradar: {RADAR}")
    print(summary(outcomes).to_string())
    for o in outcomes:
        if o.case.expected == Expected.CHANGE and o.hit is None:
            print(f"promašeno: {o.case.id}")
        if o.false_alerts:
            print(f"lažno ili pre prozora: {o.case.id} ({o.false_alerts})")


if __name__ == "__main__":
    main()
