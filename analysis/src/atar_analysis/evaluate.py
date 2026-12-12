"""Ocena detektora na poznatim slučajevima.

Za slučaj sa promenom upozorenje je pogodak ako je potvrđeno u prozoru događaja ili
najkasnije `grace` dana posle njega. Hansen zna samo godinu gubitka, pa mu je rok duži:
seča iz zime se u optici vidi tek kad olista okolna šuma. Svako upozorenje pre prozora
je lažno, kao i svako upozorenje na mirnoj šumi.

Lažna upozorenja se broje po godini nadzora: vreme od prvog snimka sa osnovicom do
početka prozora (slučaj sa promenom) ili do kraja serije (mirna šuma).

Pokretanje: `uv run python -m atar_analysis.evaluate`
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import pandas as pd

from atar_analysis.cases import Case, Expected, GeometrySource, load_cases
from atar_analysis.detector import Alert, Settings, anomalies, detect
from atar_analysis.s2 import SAMPLES
from atar_analysis.sample import read_samples

GRACE_DAYS = {GeometrySource.EMS: 60, GeometrySource.HANSEN: 183}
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


def size_class(case: Case) -> str:
    if case.geometry_source == GeometrySource.EMS:
        return "požar"
    for low, high, label in SIZE_CLASSES:
        if low <= (case.area_ha or 0) < high:
            return label
    return "5+ ha"


def outcome(case: Case, samples: pd.DataFrame, settings: Settings) -> Outcome:
    alerts = detect(samples, settings)
    table = anomalies(samples, settings)
    with_baseline = table.drop(columns="acquired").notna().any(axis=1)
    first = table["acquired"][with_baseline].min()
    last = table["acquired"].max()
    if case.expected == Expected.CHANGE:
        end = case.event_end + timedelta(days=GRACE_DAYS.get(case.geometry_source, 60))
        hit = next((a for a in alerts if case.event_start <= a.confirmed <= end), None)
        false = [a for a in alerts if a.confirmed < case.event_start]
        watched_until = case.event_start
    else:
        hit, false = None, alerts
        watched_until = last
    watched = max(0.0, (watched_until - first).days / 365.25) if isinstance(first, date) else 0.0
    return Outcome(case, hit, len(false), watched)


def evaluate(cases: list[Case], samples: pd.DataFrame, settings: Settings) -> list[Outcome]:
    groups = dict(tuple(samples.groupby("case_id")))
    return [outcome(c, groups[c.id], settings) for c in cases if c.id in groups]


def summary(outcomes: list[Outcome]) -> pd.DataFrame:
    """Po grupi: broj slučajeva, pogođeno, medijana kašnjenja, lažna upozorenja po godini."""
    rows = []
    for o in outcomes:
        group = size_class(o.case) if o.case.expected == Expected.CHANGE else "mirna šuma"
        rows.append(
            {
                "group": group,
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


def main() -> None:
    cases = [c for c in load_cases() if c.ready]
    samples = read_samples(SAMPLES)
    samples["acquired"] = samples["acquired"].dt.date
    settings = Settings()
    outcomes = evaluate(cases, samples, settings)
    print(settings)
    print(summary(outcomes).to_string())
    for o in outcomes:
        if o.case.expected == Expected.CHANGE and o.hit is None:
            print(f"promašeno: {o.case.id}")
        if o.false_alerts:
            print(f"lažno ili pre prozora: {o.case.id} ({o.false_alerts})")


if __name__ == "__main__":
    main()
