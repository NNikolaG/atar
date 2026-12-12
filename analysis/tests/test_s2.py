import json
import math
from datetime import date
from pathlib import Path

from atar_analysis.s2 import parse

# Pravi isečak Statistical API odgovora za zgarište Gabrovnica (fire-2026-emsr914-aoi03,
# 20 m): okvir ima 6230 piksela, a sam poligon 1523.
RESPONSE = json.loads((Path(__file__).parent / "fixtures" / "s2-statistics.json").read_text())
POLYGON_PIXELS = 1523


def test_parse_measures_validity_against_polygon_not_bbox():
    samples = {(s.acquired, s.index): s for s in parse(RESPONSE, "c", 20, POLYGON_PIXELS)}

    clear = samples[(date(2026, 7, 1), "ndvi")]
    assert clear.valid_fraction == 1.0
    assert 0.8 < clear.p50 < 0.95
    assert clear.scl_vegetation > 0.95

    shadow = samples[(date(2026, 7, 6), "ndvi")]
    assert 0.8 < shadow.valid_fraction < 0.9
    assert shadow.scl_shadow > 0.9  # senka se ne maskira, ali se vidi u udelu klase

    cloudy = samples[(date(2026, 1, 2), "nbr")]
    assert cloudy.valid_fraction == 0.0
    assert math.isnan(cloudy.mean) and math.isnan(cloudy.scl_vegetation)
