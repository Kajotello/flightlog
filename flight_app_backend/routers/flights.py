from typing import List, Optional
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import text, select, func

import models, schemas
from deps import get_db
from services.flight_airspace import recompute_flight_airspace
from services import flight_search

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


@router.get("/search", response_model=schemas.FlightSearchPage)
def search_flights(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    date_from: Optional[date] = Query(None),
    date_to: Optional[date] = Query(None),
    departure_airport_id: Optional[int] = Query(None),
    arrival_airport_id: Optional[int] = Query(None),
    departure_country_iso: Optional[str] = Query(None, min_length=2, max_length=2),
    arrival_country_iso: Optional[str] = Query(None, min_length=2, max_length=2),
    airline_id: Optional[int] = Query(None),
    plane_id: Optional[int] = Query(None),
    plane_type_id: Optional[int] = Query(None),
    manufacturer_id: Optional[int] = Query(None),
    aircraft_type: Optional[str] = Query(None),
    aircraft_family: Optional[str] = Query(None),
    callsign: Optional[str] = Query(None),
    number: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    items, total = flight_search.search_flights(
        db,
        page=page,
        page_size=page_size,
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
    return schemas.FlightSearchPage(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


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
        selectinload(models.Flight.country_segments).selectinload(models.FlightCountrySegment.country),
        selectinload(models.Flight.fir_segments).selectinload(models.FlightFirSegment.fir),
    )

    flight_obj = db.execute(
        select(models.Flight).where(models.Flight.id == flight_id).options(*flight_options)
    ).scalar_one_or_none()
    if flight_obj is None:
        raise HTTPException(status_code=404, detail="Flight not found")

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
    else:
        flight_obj.trajectory = None
        flight_obj.length = None
        flight_obj.altitude = None
        if flight_obj.start_time and flight_obj.end_time:
            flight_obj.duration = (flight_obj.end_time - flight_obj.start_time).total_seconds()
        else:
            flight_obj.duration = None

    flight_obj.countries_flown = [
        {
            "start": segment.entry_time,
            "end": segment.exit_time,
            "duration_seconds": segment.duration_seconds,
            "country": segment.country,
        }
        for segment in flight_obj.country_segments
    ]
    flight_obj.firs_flown = [
        {
            "start": segment.entry_time,
            "end": segment.exit_time,
            "duration_seconds": segment.duration_seconds,
            "fir": segment.fir,
        }
        for segment in flight_obj.fir_segments
    ]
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


def _fill_times_from_trajectory(db: Session, flight: models.Flight) -> None:
    if flight.trajectory is None:
        return
    if flight.start_time is not None and flight.end_time is not None:
        return
    traj_start, traj_end = db.execute(
        select(
            func.startTimestamp(models.Flight.trajectory),
            func.endTimestamp(models.Flight.trajectory),
        ).where(models.Flight.id == flight.id)
    ).one()
    if flight.start_time is None:
        flight.start_time = traj_start
    if flight.end_time is None:
        flight.end_time = traj_end


@router.post("/add")
def create_flight(flight_data: schemas.FlightCreate, db: Session = Depends(get_db)):
    if db.get(models.Airport, flight_data.departure_airport_id) is None:
        raise HTTPException(status_code=400, detail="Departure airport not found")
    if db.get(models.Airport, flight_data.arrival_airport_id) is None:
        raise HTTPException(status_code=400, detail="Arrival airport not found")
    if db.get(models.Airline, flight_data.airline_id) is None:
        raise HTTPException(status_code=400, detail="Airline not found")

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
        _fill_times_from_trajectory(db, new_flight)
        if new_flight.trajectory is not None:
            recompute_flight_airspace(db, new_flight.id)
        db.commit()
        db.refresh(new_flight)
        return {'response': 'OK'}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Database error: {str(e)}")


@router.put("/{flight_id}/trajectory")
def upload_flight_trajectory(
    flight_id: int,
    trajectory_data: schemas.FlightTrajectoryUpdate,
    db: Session = Depends(get_db),
):
    flight = db.get(models.Flight, flight_id)
    if flight is None:
        raise HTTPException(status_code=404, detail="Flight not found")

    flight.trajectory = trajectory_data.trajectory
    if trajectory_data.ground_speed_reported is not None:
        flight.ground_speed_reported = trajectory_data.ground_speed_reported
    if trajectory_data.vertical_speed_reported is not None:
        flight.vertical_speed_reported = trajectory_data.vertical_speed_reported
    if trajectory_data.track_reported is not None:
        flight.track_reported = trajectory_data.track_reported
    if trajectory_data.start_time is not None:
        flight.start_time = trajectory_data.start_time
    if trajectory_data.end_time is not None:
        flight.end_time = trajectory_data.end_time

    try:
        db.flush()
        _fill_times_from_trajectory(db, flight)
        recompute_flight_airspace(db, flight.id)
        db.commit()
        return {'response': 'OK'}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Database error: {str(e)}")
