"""Detektor promene: merenja jednog poligona ulaz, upozorenja izlaz.

Čista funkcija bez mreže i fajlova, da bi se kasnije prenela u SQL ili `processing/`.

Kako radi:
1. Snimak je upotrebljiv ako je dovoljno piksela bez oblaka (`valid_fraction`) i ako
   senka oblaka ne pokriva previše (`scl_shadow`).
2. Za svaki upotrebljiv snimak osnovica je medijana istog indeksa na upotrebljivim
   snimcima iz prethodnih godina, u istom dobu godine (± `season_days`). Tako se
   jesenje žutilo i zima porede sa jeseni i zimom, a ne sa letom.
3. Snimak je sumnjiv kad je bar jedan indeks pao ispod osnovice za više od praga.
   Van vegetacije (listopadna šuma bez lišća, žutilo, sneg na ivicama) indeksi skaču
   i na mirnoj šumi, pa tada važi viši prag ili se snimak ne gleda.
4. Upozorenje ide tek kad je `confirmations` upotrebljivih snimaka zaredom sumnjivo:
   jedan snimak sa senkom ili izmaglicom koju maska ne uhvati ne diže uzbunu.
5. Posle upozorenja promena se ne prijavljuje ponovo dok se indeksi ne vrate blizu
   osnovice (pola praga) na isto toliko snimaka zaredom.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date

import numpy as np
import pandas as pd


@dataclass(frozen=True)
class Settings:
    thresholds: dict[str, float] = field(default_factory=lambda: {"ndvi": 0.2, "nbr": 0.2})
    season: tuple[int, ...] = (5, 6, 7, 8, 9)  # meseci vegetacije, u kojima važi `thresholds`
    off_season_thresholds: dict[str, float] | None = None  # None: van vegetacije bez upozorenja
    statistic: str = "p50"  # kolona merenja: mean, p50, p25, p10
    min_valid_fraction: float = 0.8
    max_shadow: float = 1.0  # 1.0: senka ne isključuje snimak (sveže zgarište je često "senka")
    season_days: int = 30
    min_baseline: int = 3  # najmanje snimaka u osnovici
    confirmations: int = 2


@dataclass(frozen=True)
class Alert:
    first_seen: date  # prvi sumnjiv snimak
    confirmed: date  # snimak koji je potvrdio promenu; tada ide upozorenje
    drops: dict[str, float]  # pad po indeksu (osnovica − vrednost), srednji na potvrdnim snimcima


def anomalies(samples: pd.DataFrame, settings: Settings) -> pd.DataFrame:
    """Odstupanje od osnovice po upotrebljivom snimku: kolone `acquired` i `delta_<indeks>`.

    `samples` su redovi u obliku `Sample` za jedan poligon i jedan senzor.
    Snimci bez dovoljne osnovice imaju NaN.
    """
    usable = samples[
        (samples["valid_fraction"] >= settings.min_valid_fraction)
        & ~(samples["scl_shadow"] > settings.max_shadow)
    ]
    wide = usable.pivot_table(
        index="acquired", columns="index", values=settings.statistic, aggfunc="first"
    ).sort_index()
    dates = pd.DatetimeIndex(wide.index)
    day = dates.day_of_year.to_numpy()
    year = dates.year.to_numpy()
    out = pd.DataFrame({"acquired": dates.date})
    for index in settings.thresholds:
        values = wide[index].to_numpy() if index in wide else np.full(len(wide), np.nan)
        delta = np.full(len(values), np.nan)
        for i in range(len(values)):
            season_gap = np.abs((day - day[i] + 182) % 365 - 182)
            base = values[(year < year[i]) & (season_gap <= settings.season_days)]
            base = base[~np.isnan(base)]
            if len(base) >= settings.min_baseline:
                delta[i] = values[i] - np.median(base)
        out[f"delta_{index}"] = delta
    return out


def detect(samples: pd.DataFrame, settings: Settings | None = None) -> list[Alert]:
    """Upozorenja za jedan poligon, hronološki."""
    settings = settings or Settings()
    table = anomalies(samples, settings)
    columns = [f"delta_{index}" for index in settings.thresholds]
    table = table.dropna(subset=columns, how="all")
    in_season = np.array([d.month in settings.season for d in table["acquired"]], dtype=bool)
    if settings.off_season_thresholds is None:
        table, in_season = table[in_season], in_season[in_season]
        off = settings.thresholds
    else:
        off = settings.off_season_thresholds
    limits = np.where(
        in_season[:, None],
        [-settings.thresholds[i] for i in settings.thresholds],
        [-off[i] for i in settings.thresholds],
    )
    deltas = table[columns].to_numpy()
    with np.errstate(invalid="ignore"):
        suspicious = (deltas <= limits).any(axis=1)
        recovered = ~(deltas <= limits / 2).any(axis=1)

    alerts: list[Alert] = []
    run = 0
    changed = False
    for i in range(len(table)):
        if changed:
            run = run + 1 if recovered[i] else 0
            if run >= settings.confirmations:
                changed, run = False, 0
            continue
        run = run + 1 if suspicious[i] else 0
        if run >= settings.confirmations:
            span = slice(i - run + 1, i + 1)
            drops = {
                index: float(-np.nanmean(deltas[span, k]))
                for k, index in enumerate(settings.thresholds)
            }
            alerts.append(
                Alert(
                    first_seen=table["acquired"].iloc[span.start],
                    confirmed=table["acquired"].iloc[i],
                    drops=drops,
                )
            )
            changed, run = True, 0
    return alerts
