from datetime import date
from pathlib import Path

from atar_analysis.detector import Settings, detect, detect_parcel
from atar_analysis.sample import read_samples

# Gabrovnica (EMSR914 AOI03): požar posle 26. 7. 2026, prvi snimak sa zgarištem 5. 8.
# Snimak 6. 7. ima pravu senku oblaka (NDVI pao sa ~0,87 na ~0,63), a sledeći je čist.
SAMPLES = Path(__file__).parent / "fixtures" / "s2-samples-gabrovnica.csv"


def gabrovnica():
    samples = read_samples(SAMPLES)
    samples["acquired"] = samples["acquired"].dt.date
    return samples


def test_one_shadowed_scene_is_not_an_alert_but_the_fire_is():
    alerts = detect(gabrovnica())

    assert [(a.first_seen, a.confirmed) for a in alerts] == [(date(2026, 8, 5), date(2026, 8, 8))]
    assert alerts[0].drops["nbr"] > 0.2


def test_without_confirmation_the_shadow_raises_a_false_alert():
    alerts = detect(gabrovnica(), Settings(confirmations=1))

    assert alerts[0].confirmed == date(2026, 7, 6)


# Hansen gubitak 2020 (0,3–1 ha): seča zimi; radar je vidi u januaru, optika tek u junu.
WINTER_CLEARING = Path(__file__).parent / "fixtures" / "samples-winter-clearing.csv"


def test_radar_reports_a_winter_clearing_once_and_optics_confirm_it():
    samples = read_samples(WINTER_CLEARING)
    samples["acquired"] = samples["acquired"].dt.date

    alerts = detect_parcel(samples)

    assert len(alerts) == 1
    assert alerts[0].confirmed == date(2020, 1, 19)
    assert set(alerts[0].sensors) == {"s1-asc", "s1-desc", "s2"}
