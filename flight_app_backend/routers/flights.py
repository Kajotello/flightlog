from typing import List
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import text, select, func

import models, schemas
from deps import get_db

router = APIRouter(prefix="/flights", tags=["flights"])


@router.get("", response_model=List[schemas.Flight])
def get_flight(db: Session = Depends(get_db)):
    flight_options = (
        selectinload(models.Flight.departure_airport),
        selectinload(models.Flight.arrival_airport),
        selectinload(models.Flight.departure_runway).selectinload(models.Runway.airport),
        selectinload(models.Flight.arrival_runway).selectinload(models.Runway.airport),
        selectinload(models.Flight.plane).selectinload(models.Plane.plane_type).selectinload(models.PlaneTypes.manufacturer),
        selectinload(models.Flight.plane).selectinload(models.Plane.registration_country),
        selectinload(models.Flight.airline).selectinload(models.Airline.country),
    )

    flights_with_traj = db.execute(
        select(
            models.Flight,
            func.st_astext(func.trajectory(models.Flight.trajectory)).label("points_data"),
            func.length(models.Flight.trajectory).label("length"),
            func.duration(models.Flight.trajectory).label("duration"),
            func.startTimestamp(models.Flight.trajectory).label("traj_start"),
            func.endTimestamp(models.Flight.trajectory).label("traj_end"),
        )
        .where(models.Flight.trajectory.is_not(None))
        .options(*flight_options)
    ).all()

    flights_without_traj = db.execute(
        select(models.Flight)
        .where(models.Flight.trajectory.is_(None))
        .options(*flight_options)
    ).scalars().all()

    flights = []
    for flight_obj, points_data, length, duration, traj_start, traj_end in flights_with_traj:
        flight_obj.trajectory = points_data
        flight_obj.length = float(length) if length is not None else None
        flight_obj.duration = duration.total_seconds() if duration is not None else None
        if flight_obj.start_time is None:
            flight_obj.start_time = traj_start
        if flight_obj.end_time is None:
            flight_obj.end_time = traj_end
        flights.append(flight_obj)

    for flight_obj in flights_without_traj:
        flight_obj.trajectory = None
        flight_obj.length = None
        if flight_obj.start_time and flight_obj.end_time:
            flight_obj.duration = (flight_obj.end_time - flight_obj.start_time).total_seconds()
        else:
            flight_obj.duration = None
        flights.append(flight_obj)

    flights.sort(key=lambda f: f.id)
    return flights


@router.get("/id/{flight_id}", response_model=schemas.FlightWithData)
def get_flight_by_id(flight_id: int, db: Session = Depends(get_db)):
    flight_options = (
        selectinload(models.Flight.departure_airport),
        selectinload(models.Flight.arrival_airport),
        selectinload(models.Flight.departure_runway).selectinload(models.Runway.airport),
        selectinload(models.Flight.arrival_runway).selectinload(models.Runway.airport),
        selectinload(models.Flight.plane).selectinload(models.Plane.plane_type).selectinload(models.PlaneTypes.manufacturer),
        selectinload(models.Flight.plane).selectinload(models.Plane.registration_country),
        selectinload(models.Flight.airline).selectinload(models.Airline.country),
    )

    flight_obj = db.execute(
        select(models.Flight).where(models.Flight.id == flight_id).options(*flight_options)
    ).scalar_one_or_none()
    if flight_obj is None:
        raise HTTPException(status_code=404, detail="Flight not found")

    structures_res = []
    if flight_obj.trajectory is not None:
        result = db.execute(
            select(
                func.st_astext(func.trajectory(models.Flight.trajectory)).label("points_data"),
                func.length(models.Flight.trajectory).label("length"),
                func.duration(models.Flight.trajectory).label("duration"),
                func.astext(func.tsample(func.getZ(models.Flight.trajectory), text("'5 seconds'::interval"))).label("altitude"),
                func.astext(func.tsample(models.Flight.ground_speed_reported, text("'5 seconds'::interval"))).label("ground_speed"),
                func.astext(func.tsample(models.Flight.vertical_speed_reported, text("'5 seconds'::interval"))).label("vertical_speed"),
                func.startTimestamp(models.Flight.trajectory).label("traj_start"),
                func.endTimestamp(models.Flight.trajectory).label("traj_end"),
            ).where(models.Flight.id == flight_id)
        ).one()

        points_data, length, duration, altitude, ground_speed, vertical_speed, traj_start, traj_end = result
        flight_obj.trajectory = points_data
        flight_obj.length = float(length) if length is not None else None
        flight_obj.duration = duration.total_seconds() if duration is not None else None
        flight_obj.ground_speed_reported = ground_speed
        flight_obj.vertical_speed_reported = vertical_speed
        flight_obj.altitude = altitude
        if flight_obj.start_time is None:
            flight_obj.start_time = traj_start
        if flight_obj.end_time is None:
            flight_obj.end_time = traj_end

        sql = text("""
            SELECT 
                c.id,
                c.name,
                c.iso_code_2,
                c.iso_code_3,
                lower(p) AS entry_time,
                upper(p) AS exit_time
            FROM 
                flights f, 
                countries c,
                LATERAL unnest(spans(getTime(atGeometry(f.trajectory::tgeompoint, c.area_simplified::geometry)))) AS p
            WHERE f.trajectory::tgeompoint && stbox(c.area_simplified::geometry) AND f.id=:id ORDER BY entry_time;
        """)
        results = db.execute(sql, {"id": flight_id}).fetchall()
        for (country_id, country_name, iso_code2, iso_code3, start, end) in results:
            if structures_res and start - structures_res[-1]['end'] < timedelta(seconds=5):
                if structures_res[-1]['country']['id'] == country_id:
                    structures_res[-1]['end'] = end
                    continue
                else:
                    start = structures_res[-1]['end']

            structures_res.append(
                {
                    'start': start,
                    'end': end,
                    'country': {
                        'id': country_id,
                        'name': country_name,
                        'iso_code_2': iso_code2,
                        'iso_code_3': iso_code3
                    }
                }
            )
    else:
        flight_obj.trajectory = None
        flight_obj.length = None
        flight_obj.altitude = None
        if flight_obj.start_time and flight_obj.end_time:
            flight_obj.duration = (flight_obj.end_time - flight_obj.start_time).total_seconds()
        else:
            flight_obj.duration = None

    flight_obj.countries_flown = structures_res
    return flight_obj


def _validate_runway_airport(db: Session, runway_id: int | None, airport_id: int, label: str):
    if runway_id is None:
        return
    runway = db.get(models.Runway, runway_id)
    if runway is None:
        raise HTTPException(status_code=400, detail=f"{label} runway not found")
    if runway.airport_id != airport_id:
        raise HTTPException(
            status_code=400,
            detail=f"{label} runway does not belong to the selected airport",
        )


@router.post("/add")
def create_flight(flight_data: schemas.FlightCreate, db: Session = Depends(get_db)):
    if db.get(models.Airport, flight_data.departure_airport_id) is None:
        raise HTTPException(status_code=400, detail="Departure airport not found")
    if db.get(models.Airport, flight_data.arrival_airport_id) is None:
        raise HTTPException(status_code=400, detail="Arrival airport not found")

    _validate_runway_airport(
        db, flight_data.departure_runway_id, flight_data.departure_airport_id, "Departure"
    )
    _validate_runway_airport(
        db, flight_data.arrival_runway_id, flight_data.arrival_airport_id, "Arrival"
    )

    new_flight = models.Flight(
        callsign=flight_data.callsign,
        number=flight_data.number,
        trajectory=flight_data.trajectory,
        ground_speed_reported=flight_data.ground_speed_reported,
        vertical_speed_reported=flight_data.vertical_speed_reported,
        track_reported=flight_data.track_reported,
        departure_airport_id=flight_data.departure_airport_id,
        arrival_airport_id=flight_data.arrival_airport_id,
        departure_runway_id=flight_data.departure_runway_id,
        arrival_runway_id=flight_data.arrival_runway_id,
        plane_id=flight_data.plane_id,
        airline_id=flight_data.airline_id,
        start_time=flight_data.start_time,
        end_time=flight_data.end_time,
        scheduled_departure=flight_data.scheduled_departure,
        scheduled_arrival=flight_data.scheduled_arrival,
    )

    try:
        db.add(new_flight)
        db.flush()

        if new_flight.trajectory is not None and (
            new_flight.start_time is None or new_flight.end_time is None
        ):
            traj_start, traj_end = db.execute(
                select(
                    func.startTimestamp(models.Flight.trajectory),
                    func.endTimestamp(models.Flight.trajectory),
                ).where(models.Flight.id == new_flight.id)
            ).one()
            if new_flight.start_time is None:
                new_flight.start_time = traj_start
            if new_flight.end_time is None:
                new_flight.end_time = traj_end

        db.commit()
        db.refresh(new_flight)
        return {'response': 'OK'}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Database error: {str(e)}")
