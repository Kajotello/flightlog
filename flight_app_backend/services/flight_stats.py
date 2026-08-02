"""Aggregate flight activity stats (count, distance, duration) for fleet/airline endpoints."""

from __future__ import annotations

import math
from collections import defaultdict
from dataclasses import dataclass
from typing import Iterable, Sequence

from geoalchemy2.shape import to_shape
from geopy.distance import great_circle
from sqlalchemy import select, func
from sqlalchemy.orm import Session, selectinload

import models


@dataclass
class ActivityTotals:
    flights_count: int
    total_distance_m: float
    total_duration_seconds: float


@dataclass
class SubtypeBucket:
    id: int | None
    key: str
    name: str
    flight_ids: list[int]


def latlon(airport: models.Airport | None) -> tuple[float, float] | None:
    if airport is None or airport.coordinates is None:
        return None
    try:
        shape = to_shape(airport.coordinates)
        return (shape.y, shape.x)
    except Exception:
        return None


# Backwards-compatible alias
_latlon = latlon


def great_circle_m(dep: models.Airport | None, arr: models.Airport | None) -> float:
    a = latlon(dep)
    b = latlon(arr)
    if a is None or b is None:
        return 0.0
    return float(great_circle(a, b).meters)


_great_circle_m = great_circle_m


def azimuth_deg(
    origin: models.Airport | None, destination: models.Airport | None
) -> float | None:
    """Initial great-circle bearing from origin to destination, degrees 0–360."""
    a = latlon(origin)
    b = latlon(destination)
    if a is None or b is None:
        return None
    lat1, lon1 = a
    lat2, lon2 = b
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dlon = math.radians(lon2 - lon1)
    y = math.sin(dlon) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlon)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


def compute_activity_totals(db: Session, flight_ids: Sequence[int]) -> ActivityTotals:
    ids = list({int(i) for i in flight_ids})
    if not ids:
        return ActivityTotals(0, 0.0, 0.0)

    traj_rows = db.execute(
        select(
            models.Flight.id,
            func.length(models.Flight.trajectory).label("dist_m"),
            func.extract("epoch", func.duration(models.Flight.trajectory)).label("dur_s"),
        )
        .where(models.Flight.id.in_(ids))
        .where(models.Flight.trajectory.is_not(None))
    ).all()
    traj_metrics = {
        row.id: (float(row.dist_m or 0.0), float(row.dur_s or 0.0))
        for row in traj_rows
    }

    flights = db.execute(
        select(models.Flight)
        .where(models.Flight.id.in_(ids))
        .options(
            selectinload(models.Flight.departure_airport),
            selectinload(models.Flight.arrival_airport),
        )
    ).scalars().all()

    total_distance = 0.0
    total_duration = 0.0
    for flight in flights:
        if flight.id in traj_metrics:
            dist, dur = traj_metrics[flight.id]
            total_distance += dist
            if dur > 0:
                total_duration += dur
            elif flight.start_time and flight.end_time:
                total_duration += (flight.end_time - flight.start_time).total_seconds()
        else:
            total_distance += _great_circle_m(flight.departure_airport, flight.arrival_airport)
            if flight.start_time and flight.end_time:
                total_duration += (flight.end_time - flight.start_time).total_seconds()

    return ActivityTotals(len(flights), total_distance, total_duration)


def flight_ids_for_manufacturer(db: Session, manufacturer_id: int) -> list[int]:
    rows = db.execute(
        select(models.Flight.id)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .join(models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id)
        .where(models.PlaneTypes.manufacturer_id == manufacturer_id)
    ).scalars().all()
    return list(rows)


def flight_ids_for_type_name(db: Session, type_name: str) -> list[int]:
    rows = db.execute(
        select(models.Flight.id)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .join(models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id)
        .where(func.lower(models.PlaneTypes.type) == type_name.strip().lower())
    ).scalars().all()
    return list(rows)


def flight_ids_for_family(db: Session, family_name: str) -> list[int]:
    rows = db.execute(
        select(models.Flight.id)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .join(models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id)
        .where(func.lower(models.PlaneTypes.family) == family_name.strip().lower())
    ).scalars().all()
    return list(rows)


def flight_ids_for_plane_type(db: Session, plane_type_id: int) -> list[int]:
    rows = db.execute(
        select(models.Flight.id)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .where(models.Plane.plane_type_id == plane_type_id)
    ).scalars().all()
    return list(rows)


def flight_ids_for_plane(db: Session, plane_id: int) -> list[int]:
    rows = db.execute(
        select(models.Flight.id).where(models.Flight.plane_id == plane_id)
    ).scalars().all()
    return list(rows)


def flight_ids_for_airline(db: Session, airline_id: int) -> list[int]:
    rows = db.execute(
        select(models.Flight.id).where(models.Flight.airline_id == airline_id)
    ).scalars().all()
    return list(rows)


def subtype_buckets_for_manufacturer(db: Session, manufacturer_id: int) -> list[SubtypeBucket]:
    """Subtypes = distinct families under manufacturer."""
    rows = db.execute(
        select(models.PlaneTypes.family, models.Flight.id)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .join(models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id)
        .where(models.PlaneTypes.manufacturer_id == manufacturer_id)
        .where(models.PlaneTypes.family.is_not(None))
    ).all()
    grouped: dict[str, list[int]] = defaultdict(list)
    for family, flight_id in rows:
        grouped[family].append(flight_id)
    return [
        SubtypeBucket(id=None, key=family, name=family, flight_ids=fids)
        for family, fids in sorted(grouped.items(), key=lambda x: x[0].lower())
    ]


def subtype_buckets_for_type_name(db: Session, type_name: str) -> list[SubtypeBucket]:
    """Subtypes = distinct families under plane_types.type."""
    rows = db.execute(
        select(models.PlaneTypes.family, models.Flight.id)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .join(models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id)
        .where(func.lower(models.PlaneTypes.type) == type_name.strip().lower())
        .where(models.PlaneTypes.family.is_not(None))
    ).all()
    grouped: dict[str, list[int]] = defaultdict(list)
    for family, flight_id in rows:
        grouped[family].append(flight_id)
    return [
        SubtypeBucket(id=None, key=family, name=family, flight_ids=fids)
        for family, fids in sorted(grouped.items(), key=lambda x: x[0].lower())
    ]


def subtype_buckets_for_family(db: Session, family_name: str) -> list[SubtypeBucket]:
    """Subtypes = plane types in family."""
    type_rows = db.execute(
        select(models.PlaneTypes)
        .where(func.lower(models.PlaneTypes.family) == family_name.strip().lower())
        .order_by(models.PlaneTypes.name)
    ).scalars().all()
    buckets = []
    for pt in type_rows:
        fids = flight_ids_for_plane_type(db, pt.id)
        if fids:
            buckets.append(
                SubtypeBucket(id=pt.id, key=str(pt.id), name=pt.name, flight_ids=fids)
            )
    return buckets


def subtype_buckets_for_plane_type(db: Session, plane_type_id: int) -> list[SubtypeBucket]:
    """Subtypes = specific planes of that type that flew."""
    rows = db.execute(
        select(models.Plane.id, models.Plane.registration, models.Flight.id)
        .join(models.Flight, models.Flight.plane_id == models.Plane.id)
        .where(models.Plane.plane_type_id == plane_type_id)
    ).all()
    grouped: dict[int, SubtypeBucket] = {}
    for plane_id, registration, flight_id in rows:
        if plane_id not in grouped:
            grouped[plane_id] = SubtypeBucket(
                id=plane_id, key=registration, name=registration, flight_ids=[]
            )
        grouped[plane_id].flight_ids.append(flight_id)
    return sorted(grouped.values(), key=lambda b: b.name.lower())


def summarize_subtype_buckets(db: Session, buckets: Iterable[SubtypeBucket]) -> list[dict]:
    result = []
    for bucket in buckets:
        totals = compute_activity_totals(db, bucket.flight_ids)
        result.append(
            {
                "id": bucket.id,
                "key": bucket.key,
                "name": bucket.name,
                "flights_count": totals.flights_count,
                "total_distance_m": totals.total_distance_m,
                "total_duration_seconds": totals.total_duration_seconds,
            }
        )
    return result


FLEET_TOP_METRICS = ("flights", "duration_seconds", "distance_m")


def trim_top_n(
    rows: list[dict],
    *,
    n: int,
    value_key: str = "value",
) -> list[dict]:
    """Sort by value desc, keep at most n, drop trailing zeros."""
    ranked = sorted(rows, key=lambda r: r[value_key], reverse=True)
    positive = [r for r in ranked if r[value_key] > 0]
    return positive[:n]


def fleet_metric_value(totals: ActivityTotals, metric: str) -> float:
    if metric == "flights":
        return float(totals.flights_count)
    if metric == "duration_seconds":
        return float(totals.total_duration_seconds)
    if metric == "distance_m":
        return float(totals.total_distance_m)
    raise ValueError(f"Unknown fleet metric: {metric}")


def top_manufacturers(db: Session, n: int, metric: str) -> list[dict]:
    mfr_ids = db.execute(
        select(models.PlaneTypes.manufacturer_id)
        .join(models.Plane, models.Plane.plane_type_id == models.PlaneTypes.id)
        .join(models.Flight, models.Flight.plane_id == models.Plane.id)
        .where(models.PlaneTypes.manufacturer_id.is_not(None))
        .distinct()
    ).scalars().all()
    rows = []
    for mfr_id in mfr_ids:
        mfr = db.get(models.AircraftManufacturer, mfr_id)
        if mfr is None:
            continue
        totals = compute_activity_totals(db, flight_ids_for_manufacturer(db, mfr_id))
        rows.append(
            {
                "id": mfr.id,
                "key": str(mfr.id),
                "name": mfr.name,
                "value": fleet_metric_value(totals, metric),
            }
        )
    return trim_top_n(rows, n=n)


def top_type_groups(db: Session, n: int, metric: str) -> list[dict]:
    type_names = db.execute(
        select(models.PlaneTypes.type)
        .join(models.Plane, models.Plane.plane_type_id == models.PlaneTypes.id)
        .join(models.Flight, models.Flight.plane_id == models.Plane.id)
        .where(models.PlaneTypes.type.is_not(None))
        .distinct()
    ).scalars().all()
    rows = []
    for type_name in type_names:
        totals = compute_activity_totals(db, flight_ids_for_type_name(db, type_name))
        rows.append(
            {
                "id": None,
                "key": type_name,
                "name": type_name,
                "value": fleet_metric_value(totals, metric),
            }
        )
    return trim_top_n(rows, n=n)


def top_families(db: Session, n: int, metric: str) -> list[dict]:
    families = db.execute(
        select(models.PlaneTypes.family)
        .join(models.Plane, models.Plane.plane_type_id == models.PlaneTypes.id)
        .join(models.Flight, models.Flight.plane_id == models.Plane.id)
        .where(models.PlaneTypes.family.is_not(None))
        .distinct()
    ).scalars().all()
    rows = []
    for family in families:
        totals = compute_activity_totals(db, flight_ids_for_family(db, family))
        rows.append(
            {
                "id": None,
                "key": family,
                "name": family,
                "value": fleet_metric_value(totals, metric),
            }
        )
    return trim_top_n(rows, n=n)


def top_plane_types(db: Session, n: int, metric: str) -> list[dict]:
    type_ids = db.execute(
        select(models.Plane.plane_type_id)
        .join(models.Flight, models.Flight.plane_id == models.Plane.id)
        .distinct()
    ).scalars().all()
    rows = []
    for type_id in type_ids:
        pt = db.get(models.PlaneTypes, type_id)
        if pt is None:
            continue
        totals = compute_activity_totals(db, flight_ids_for_plane_type(db, type_id))
        rows.append(
            {
                "id": pt.id,
                "key": str(pt.id),
                "name": pt.name,
                "value": fleet_metric_value(totals, metric),
            }
        )
    return trim_top_n(rows, n=n)


def top_planes(db: Session, n: int, metric: str) -> list[dict]:
    plane_ids = db.execute(
        select(models.Flight.plane_id)
        .where(models.Flight.plane_id.is_not(None))
        .distinct()
    ).scalars().all()
    rows = []
    for plane_id in plane_ids:
        plane = db.get(models.Plane, plane_id)
        if plane is None:
            continue
        totals = compute_activity_totals(db, flight_ids_for_plane(db, plane_id))
        rows.append(
            {
                "id": plane.id,
                "key": plane.registration,
                "name": plane.registration,
                "value": fleet_metric_value(totals, metric),
            }
        )
    return trim_top_n(rows, n=n)


def top_airlines(db: Session, n: int, metric: str) -> list[dict]:
    airline_ids = db.execute(
        select(models.Flight.airline_id).distinct()
    ).scalars().all()
    rows = []
    for airline_id in airline_ids:
        airline = db.get(models.Airline, airline_id)
        if airline is None:
            continue
        totals = compute_activity_totals(db, flight_ids_for_airline(db, airline_id))
        rows.append(
            {
                "id": airline.id,
                "key": str(airline.id),
                "name": airline.common_name or airline.full_name or str(airline.id),
                "value": fleet_metric_value(totals, metric),
            }
        )
    return trim_top_n(rows, n=n)


def overview_manufacturers(db: Session) -> list[models.AircraftManufacturer]:
    return list(
        db.execute(
            select(models.AircraftManufacturer)
            .where(
                models.AircraftManufacturer.id.in_(
                    select(models.PlaneTypes.manufacturer_id)
                    .join(models.Plane, models.Plane.plane_type_id == models.PlaneTypes.id)
                    .join(models.Flight, models.Flight.plane_id == models.Plane.id)
                    .where(models.PlaneTypes.manufacturer_id.is_not(None))
                    .distinct()
                )
            )
            .order_by(models.AircraftManufacturer.name)
        ).scalars().all()
    )


def overview_type_groups(db: Session) -> list[str]:
    return list(
        db.execute(
            select(models.PlaneTypes.type)
            .join(models.Plane, models.Plane.plane_type_id == models.PlaneTypes.id)
            .join(models.Flight, models.Flight.plane_id == models.Plane.id)
            .where(models.PlaneTypes.type.is_not(None))
            .distinct()
            .order_by(models.PlaneTypes.type)
        ).scalars().all()
    )


def overview_families(db: Session) -> list[str]:
    return list(
        db.execute(
            select(models.PlaneTypes.family)
            .join(models.Plane, models.Plane.plane_type_id == models.PlaneTypes.id)
            .join(models.Flight, models.Flight.plane_id == models.Plane.id)
            .where(models.PlaneTypes.family.is_not(None))
            .distinct()
            .order_by(models.PlaneTypes.family)
        ).scalars().all()
    )


def overview_plane_types(db: Session) -> list[models.PlaneTypes]:
    return list(
        db.execute(
            select(models.PlaneTypes)
            .options(selectinload(models.PlaneTypes.manufacturer))
            .where(
                models.PlaneTypes.id.in_(
                    select(models.Plane.plane_type_id)
                    .join(models.Flight, models.Flight.plane_id == models.Plane.id)
                    .distinct()
                )
            )
            .order_by(models.PlaneTypes.name)
        ).scalars().all()
    )


def overview_planes(db: Session) -> list[models.Plane]:
    return list(
        db.execute(
            select(models.Plane)
            .options(
                selectinload(models.Plane.plane_type).selectinload(
                    models.PlaneTypes.manufacturer
                ),
                selectinload(models.Plane.registration_country),
            )
            .where(
                models.Plane.id.in_(
                    select(models.Flight.plane_id)
                    .where(models.Flight.plane_id.is_not(None))
                    .distinct()
                )
            )
            .order_by(models.Plane.registration)
        ).scalars().all()
    )


def overview_airlines(db: Session) -> list[models.Airline]:
    return list(
        db.execute(
            select(models.Airline)
            .options(selectinload(models.Airline.country))
            .where(
                models.Airline.id.in_(
                    select(models.Flight.airline_id).distinct()
                )
            )
            .order_by(models.Airline.common_name)
        ).scalars().all()
    )
