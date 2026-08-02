"""Advanced paginated flight search with optional filters for UI selection."""

from __future__ import annotations

from datetime import date, datetime, time, timezone

from sqlalchemy import Select, select, func, and_
from sqlalchemy.orm import Session, selectinload, aliased

import models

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


def _day_start(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


def _day_end(d: date) -> datetime:
    return datetime.combine(d, time.max, tzinfo=timezone.utc)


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


def _filtered_query(
    *,
    date_from: date | None = None,
    date_to: date | None = None,
    departure_airport_id: int | None = None,
    arrival_airport_id: int | None = None,
    departure_country_iso: str | None = None,
    arrival_country_iso: str | None = None,
    airline_id: int | None = None,
    plane_id: int | None = None,
    plane_type_id: int | None = None,
    manufacturer_id: int | None = None,
    aircraft_type: str | None = None,
    aircraft_family: str | None = None,
    callsign: str | None = None,
    number: str | None = None,
) -> Select:
    dep_airport = aliased(models.Airport)
    arr_airport = aliased(models.Airport)

    stmt = select(models.Flight)
    needs_dep_join = departure_country_iso is not None
    needs_arr_join = arrival_country_iso is not None
    needs_plane_join = any(
        v is not None
        for v in (plane_type_id, manufacturer_id, aircraft_type, aircraft_family)
    )

    if needs_dep_join:
        stmt = stmt.join(dep_airport, models.Flight.departure_airport_id == dep_airport.id)
    if needs_arr_join:
        stmt = stmt.join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
    if needs_plane_join:
        stmt = stmt.join(models.Plane, models.Flight.plane_id == models.Plane.id)
        if any(v is not None for v in (manufacturer_id, aircraft_type, aircraft_family)):
            stmt = stmt.join(
                models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id
            )

    filters = []

    if departure_airport_id is not None:
        filters.append(models.Flight.departure_airport_id == departure_airport_id)
    if arrival_airport_id is not None:
        filters.append(models.Flight.arrival_airport_id == arrival_airport_id)
    if departure_country_iso is not None:
        filters.append(dep_airport.iso_country == departure_country_iso.upper())
    if arrival_country_iso is not None:
        filters.append(arr_airport.iso_country == arrival_country_iso.upper())
    if airline_id is not None:
        filters.append(models.Flight.airline_id == airline_id)
    if plane_id is not None:
        filters.append(models.Flight.plane_id == plane_id)
    if plane_type_id is not None:
        filters.append(models.Plane.plane_type_id == plane_type_id)
    if manufacturer_id is not None:
        filters.append(models.PlaneTypes.manufacturer_id == manufacturer_id)
    if aircraft_type is not None:
        filters.append(models.PlaneTypes.type == aircraft_type)
    if aircraft_family is not None:
        filters.append(models.PlaneTypes.family == aircraft_family)
    if callsign:
        filters.append(models.Flight.callsign.ilike(f"%{callsign}%"))
    if number:
        filters.append(models.Flight.number.ilike(f"%{number}%"))

    if date_from is not None or date_to is not None:
        # Prefer actual departure; fall back to scheduled departure.
        event_time = func.coalesce(
            models.Flight.start_time, models.Flight.scheduled_departure
        )
        if date_from is not None:
            filters.append(event_time >= _day_start(date_from))
        if date_to is not None:
            filters.append(event_time <= _day_end(date_to))

    if filters:
        stmt = stmt.where(and_(*filters))
    return stmt


def search_flights(
    db: Session,
    *,
    page: int = 1,
    page_size: int = 20,
    date_from: date | None = None,
    date_to: date | None = None,
    departure_airport_id: int | None = None,
    arrival_airport_id: int | None = None,
    departure_country_iso: str | None = None,
    arrival_country_iso: str | None = None,
    airline_id: int | None = None,
    plane_id: int | None = None,
    plane_type_id: int | None = None,
    manufacturer_id: int | None = None,
    aircraft_type: str | None = None,
    aircraft_family: str | None = None,
    callsign: str | None = None,
    number: str | None = None,
) -> tuple[list[models.Flight], int]:
    base = _filtered_query(
        date_from=date_from,
        date_to=date_to,
        departure_airport_id=departure_airport_id,
        arrival_airport_id=arrival_airport_id,
        departure_country_iso=departure_country_iso,
        arrival_country_iso=arrival_country_iso,
        airline_id=airline_id,
        plane_id=plane_id,
        plane_type_id=plane_type_id,
        manufacturer_id=manufacturer_id,
        aircraft_type=aircraft_type,
        aircraft_family=aircraft_family,
        callsign=callsign,
        number=number,
    )

    total = int(
        db.execute(select(func.count()).select_from(base.subquery())).scalar_one()
    )

    event_time = func.coalesce(
        models.Flight.start_time, models.Flight.scheduled_departure
    )
    page_stmt = (
        base.options(*FLIGHT_LOAD_OPTIONS)
        .order_by(event_time.desc().nullslast(), models.Flight.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    flights = list(db.execute(page_stmt).scalars().unique().all())
    return _attach_traj_metrics(db, flights), total
