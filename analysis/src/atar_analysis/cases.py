"""Poznati slučajevi promena (i mirne parcele) na kojima se ocenjuje detektor.

Slučaj je GeoJSON Feature u nekom fajlu iz `analysis/cases/`. Promena se desila
negde u prozoru [event_start, event_end]; za mirne parcele prozor je period u kom
promene nije bilo. Slučaj bez izvora, prozora ili geometrije ne ulazi u ocenu.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from pathlib import Path

from shapely.geometry import shape
from shapely.geometry.base import BaseGeometry

CASES_DIR = Path(__file__).resolve().parents[2] / "cases"


class Kind(StrEnum):
    FIRE = "fire"
    CLEARING = "clearing"
    FOREST_LOSS = "forest_loss"  # gubitak šume nepoznatog uzroka (Hansen): seča, požar, vetrolom
    WINDTHROW = "windthrow"
    FLOOD = "flood"
    STABLE_FOREST = "stable_forest"
    CROPLAND = "cropland"
    GRASSLAND = "grassland"


class Expected(StrEnum):
    CHANGE = "change"
    NO_CHANGE = "no_change"


class GeometrySource(StrEnum):
    EMS = "ems"  # Copernicus EMS Rapid Mapping, granica sa snimka visoke rezolucije
    HANSEN = "hansen"  # Hansen Global Forest Change, godina gubitka po pikselu (Landsat)
    MANUAL = "manual"  # nacrtano ručno na snimku koji nije Sentinel
    NONE = "none"  # još nema granice


@dataclass(frozen=True)
class Case:
    id: str
    kind: Kind
    expected: Expected
    event_start: date
    event_end: date
    source: str
    geometry_source: GeometrySource
    geometry: BaseGeometry | None
    area_ha: float | None = None
    place: str = ""
    notes: str = ""
    # Parcela napravljena oko drugog slučaja (`atar_analysis.parcels`): id tog slučaja
    # i udeo parcele koji zauzima njegova promena.
    parent: str = ""
    change_fraction: float | None = None

    @property
    def ready(self) -> bool:
        """Da li slučaj može u ocenu: ima izvor, prozor i granicu."""
        return bool(self.source) and self.geometry is not None and not self.geometry.is_empty


def case_from_feature(feature: dict) -> Case:
    p = feature["properties"]
    start = date.fromisoformat(p["event_start"])
    end = date.fromisoformat(p["event_end"])
    if end < start:
        raise ValueError(f"{p['id']}: event_end je pre event_start")
    if not p.get("source"):
        raise ValueError(f"{p['id']}: slučaj nema izvor")
    geometry = shape(feature["geometry"]) if feature.get("geometry") else None
    return Case(
        id=p["id"],
        kind=Kind(p["kind"]),
        expected=Expected(p["expected"]),
        event_start=start,
        event_end=end,
        source=p["source"],
        geometry_source=GeometrySource(p["geometry_source"]),
        geometry=geometry,
        area_ha=p.get("area_ha"),
        place=p.get("place", ""),
        notes=p.get("notes", ""),
        parent=p.get("parent", ""),
        change_fraction=p.get("change_fraction"),
    )


def load_cases(directory: Path = CASES_DIR) -> list[Case]:
    """Svi slučajevi iz svih `*.geojson` fajlova; id mora biti jedinstven."""
    cases: list[Case] = []
    for path in sorted(directory.glob("*.geojson")):
        collection = json.loads(path.read_text())
        cases.extend(case_from_feature(f) for f in collection["features"])
    ids = [c.id for c in cases]
    duplicates = {i for i in ids if ids.count(i) > 1}
    if duplicates:
        raise ValueError(f"ponovljeni id slučajeva: {sorted(duplicates)}")
    return cases
