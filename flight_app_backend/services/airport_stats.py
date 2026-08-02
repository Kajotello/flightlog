"""Per-airport stats: general counts, runways, destinations, most-common, flight timelines."""

from __future__ import annotations

from collections import Counter
from datetime import datetime
from typing import Literal

from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, selectinload

import models
from services import flight_stats

AirportRole = Literal["departure", "arrival", "both"]
RunwayUsage = Literal["takeoff", "landing", "both", "unused"]

FLIGHT_LOAD_OPTIONS = (
    selectinload(models.Flight.departure_airport),
    selectinload(models.Flight.arrival_airport),
    selectinload(models.Flight.departure_runway).selectinload(models.Runway.airport),
    selectinload(models.Flight.arrival_runway).selectinload(models.Runway.airport),
    selectinload(models.Flight.plane)
    .selectinload(models.Plane.plane_type)
    .selectinload(models.PlaneTypes.manufacturer),
    selectinload(models.Flight.plane).selectinload(models.Plane.registration_country),
    selectinload(models.Flight.airline).selectinload(models.Airline.country),
)


def get_airport(db: Session, airport_id: int) -> models.Airport | None:
    return db.get(models.Airport, airport_id)


def _role_filter(airport_id: int, role: AirportRole):
    if role == "departure":
        return models.Flight.departure_airport_id == airport_id
    if role == "arrival":
        return models.Flight.arrival_airport_id == airport_id
    return or_(
        models.Flight.departure_airport_id == airport_id,
        models.Flight.arrival_airport_id == airport_id,
    )


def _event_times(flight: models.Flight, airport_id: int, role: AirportRole) -> list[datetime]:
    times: list[datetime] = []
    if role in ("departure", "both") and flight.departure_airport_id == airport_id:
        t = flight.start_time or flight.scheduled_departure
        if t is not None:
            times.append(t)
    if role in ("arrival", "both") and flight.arrival_airport_id == airport_id:
        t = flight.end_time or flight.scheduled_arrival
        if t is not None:
            times.append(t)
    return times


def _attach_traj_metrics(db: Session, flights: list[models.Flight]) -> list[models.Flight]:
    if not flights:
        return []
    ids = [f.id for f in flights]
    traj_rows = {
        row.id: row
        for row in db.execute(
            select(
                models.Flight.id,
                func.st_astext(func.trajectory(models.Flight.trajectory)).label("points_data"),
                func.length(models.Flight.trajectory).label("length"),
                func.duration(models.Flight.trajectory).label("duration"),
                func.startTimestamp(models.Flight.trajectory).label("traj_start"),
                func.endTimestamp(models.Flight.trajectory).label("traj_end"),
            )
            .where(models.Flight.id.in_(ids))
            .where(models.Flight.trajectory.is_not(None))
        ).all()
    }
    for flight in flights:
        row = traj_rows.get(flight.id)
        if row is None:
            flight.trajectory = None
            flight.length = None
            if flight.start_time and flight.end_time:
                flight.duration = (flight.end_time - flight.start_time).total_seconds()
            else:
                flight.duration = None
            continue
        flight.trajectory = row.points_data
        flight.length = float(row.length) if row.length is not None else None
        flight.duration = row.duration.total_seconds() if row.duration is not None else None
        if flight.start_time is None:
            flight.start_time = row.traj_start
        if flight.end_time is None:
            flight.end_time = row.traj_end
    return flights


def list_flights(db: Session, airport_id: int, role: AirportRole) -> list[models.Flight]:
    flights = list(
        db.execute(
            select(models.Flight)
            .where(_role_filter(airport_id, role))
            .options(*FLIGHT_LOAD_OPTIONS)
            .order_by(models.Flight.id)
        ).scalars().all()
    )
    return _attach_traj_metrics(db, flights)


def general_stats(db: Session, airport_id: int) -> dict:
    departures = db.execute(
        select(func.count(models.Flight.id)).where(
            models.Flight.departure_airport_id == airport_id
        )
    ).scalar_one()
    arrivals = db.execute(
        select(func.count(models.Flight.id)).where(
            models.Flight.arrival_airport_id == airport_id
        )
    ).scalar_one()

    destination_airports = db.execute(
        select(func.count(func.distinct(models.Flight.arrival_airport_id))).where(
            models.Flight.departure_airport_id == airport_id
        )
    ).scalar_one()

    arr_airport = models.Airport
    destination_countries = db.execute(
        select(func.count(func.distinct(arr_airport.iso_country)))
        .select_from(models.Flight)
        .join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
        .where(models.Flight.departure_airport_id == airport_id)
    ).scalar_one()

    departing_airlines = db.execute(
        select(func.count(func.distinct(models.Flight.airline_id))).where(
            models.Flight.departure_airport_id == airport_id
        )
    ).scalar_one()

    aircraft = db.execute(
        select(func.count(func.distinct(models.Flight.plane_id)))
        .where(_role_filter(airport_id, "both"))
        .where(models.Flight.plane_id.is_not(None))
    ).scalar_one()

    aircraft_types = db.execute(
        select(func.count(func.distinct(models.Plane.plane_type_id)))
        .select_from(models.Flight)
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .where(_role_filter(airport_id, "both"))
    ).scalar_one()

    return {
        "departures": int(departures or 0),
        "arrivals": int(arrivals or 0),
        "destination_airports": int(destination_airports or 0),
        "destination_countries": int(destination_countries or 0),
        "departing_airlines": int(departing_airlines or 0),
        "aircraft": int(aircraft or 0),
        "aircraft_types": int(aircraft_types or 0),
    }


def _runway_usage(takeoff: int, landing: int) -> RunwayUsage:
    if takeoff and landing:
        return "both"
    if takeoff:
        return "takeoff"
    if landing:
        return "landing"
    return "unused"


def runway_stats(db: Session, airport_id: int) -> list[dict]:
    runways = list(
        db.execute(
            select(models.Runway)
            .where(models.Runway.airport_id == airport_id)
            .order_by(models.Runway.id)
        ).scalars().all()
    )
    takeoff_counts = dict(
        db.execute(
            select(models.Flight.departure_runway_id, func.count(models.Flight.id))
            .where(models.Flight.departure_airport_id == airport_id)
            .where(models.Flight.departure_runway_id.is_not(None))
            .group_by(models.Flight.departure_runway_id)
        ).all()
    )
    landing_counts = dict(
        db.execute(
            select(models.Flight.arrival_runway_id, func.count(models.Flight.id))
            .where(models.Flight.arrival_airport_id == airport_id)
            .where(models.Flight.arrival_runway_id.is_not(None))
            .group_by(models.Flight.arrival_runway_id)
        ).all()
    )

    rows = []
    for rw in runways:
        takeoff = int(takeoff_counts.get(rw.id, 0) or 0)
        landing = int(landing_counts.get(rw.id, 0) or 0)
        rows.append(
            {
                "runway": rw,
                "takeoff_count": takeoff,
                "landing_count": landing,
                "usage": _runway_usage(takeoff, landing),
            }
        )
    return rows


def destination_stats(db: Session, airport: models.Airport) -> list[dict]:
    dest_ids = db.execute(
        select(models.Flight.arrival_airport_id)
        .where(models.Flight.departure_airport_id == airport.id)
        .distinct()
    ).scalars().all()
    if not dest_ids:
        return []

    destinations = list(
        db.execute(
            select(models.Airport)
            .where(models.Airport.id.in_(dest_ids))
            .order_by(models.Airport.name)
        ).scalars().all()
    )

    rows = []
    for dest in destinations:
        az = flight_stats.azimuth_deg(airport, dest)
        dist = flight_stats.great_circle_m(airport, dest)
        rows.append(
            {
                "airport": dest,
                "azimuth_deg": float(az if az is not None else 0.0),
                "distance_m": float(dist),
            }
        )
    return rows


def most_common(db: Session, airport_id: int, k: int) -> dict:
    flights = list(
        db.execute(
            select(models.Flight)
            .where(_role_filter(airport_id, "both"))
            .options(
                selectinload(models.Flight.departure_airport),
                selectinload(models.Flight.arrival_airport),
                selectinload(models.Flight.airline).selectinload(models.Airline.country),
                selectinload(models.Flight.plane).selectinload(models.Plane.plane_type).selectinload(
                    models.PlaneTypes.manufacturer
                ),
            )
        ).scalars().all()
    )

    airline_counts: Counter[int] = Counter()
    country_counts: Counter[str] = Counter()
    type_counts: Counter[int] = Counter()
    airlines_by_id: dict[int, models.Airline] = {}
    types_by_id: dict[int, models.PlaneTypes] = {}

    for flight in flights:
        airline_counts[flight.airline_id] += 1
        airlines_by_id[flight.airline_id] = flight.airline

        if flight.departure_airport_id == airport_id:
            other = flight.arrival_airport
        else:
            other = flight.departure_airport
        if other is not None and other.iso_country:
            country_counts[other.iso_country] += 1

        if flight.plane is not None and flight.plane.plane_type is not None:
            pt = flight.plane.plane_type
            type_counts[pt.id] += 1
            types_by_id[pt.id] = pt

    countries = {
        c.iso_code_2: c
        for c in db.execute(
            select(models.Country).where(
                models.Country.iso_code_2.in_(list(country_counts.keys()) or ["__none__"])
            )
        ).scalars().all()
    }

    top_airlines = []
    for airline_id, count in airline_counts.most_common(k):
        airline = airlines_by_id.get(airline_id)
        if airline is None:
            continue
        top_airlines.append({"airline": airline, "flight_count": count})

    top_countries = []
    for iso, count in country_counts.most_common(k):
        country = countries.get(iso)
        if country is None:
            continue
        top_countries.append({"country": country, "flight_count": count})

    top_types = []
    for type_id, count in type_counts.most_common(k):
        pt = types_by_id.get(type_id)
        if pt is None:
            continue
        top_types.append({"plane_type": pt, "flight_count": count})

    return {
        "airlines": top_airlines,
        "countries": top_countries,
        "aircraft_types": top_types,
    }


def _collect_event_times(db: Session, airport_id: int, role: AirportRole) -> list[datetime]:
    flights = list(
        db.execute(
            select(models.Flight).where(_role_filter(airport_id, role))
        ).scalars().all()
    )
    # Fill missing times from trajectory when possible
    ids_needing = [
        f.id
        for f in flights
        if (f.start_time is None or f.end_time is None) and f.trajectory is not None
    ]
    if ids_needing:
        traj_times = {
            row.id: (row.traj_start, row.traj_end)
            for row in db.execute(
                select(
                    models.Flight.id,
                    func.startTimestamp(models.Flight.trajectory).label("traj_start"),
                    func.endTimestamp(models.Flight.trajectory).label("traj_end"),
                ).where(models.Flight.id.in_(ids_needing))
            ).all()
        }
        for flight in flights:
            if flight.id not in traj_times:
                continue
            traj_start, traj_end = traj_times[flight.id]
            if flight.start_time is None:
                flight.start_time = traj_start
            if flight.end_time is None:
                flight.end_time = traj_end

    times: list[datetime] = []
    for flight in flights:
        times.extend(_event_times(flight, airport_id, role))
    return times


def flights_by_month(db: Session, airport_id: int, role: AirportRole) -> list[dict]:
    counts = Counter(t.month for t in _collect_event_times(db, airport_id, role))
    return [{"month": m, "count": int(counts.get(m, 0))} for m in range(1, 13)]


def flights_by_hour(db: Session, airport_id: int, role: AirportRole) -> list[dict]:
    counts = Counter(t.hour for t in _collect_event_times(db, airport_id, role))
    return [{"hour": h, "count": int(counts.get(h, 0))} for h in range(24)]


def flights_by_day_hour(db: Session, airport_id: int, role: AirportRole) -> list[dict]:
    counts: Counter[tuple[int, int]] = Counter()
    for t in _collect_event_times(db, airport_id, role):
        day = t.timetuple().tm_yday
        counts[(day, t.hour)] += 1
    return [
        {"day_of_year": day, "hour": hour, "count": count}
        for (day, hour), count in sorted(counts.items())
    ]
