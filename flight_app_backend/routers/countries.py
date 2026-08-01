from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload, aliased
from sqlalchemy import select, or_, func, text

import models, schemas
from deps import get_db
from services import country_stats

router = APIRouter(prefix="/country", tags=["countries"])


CountryTopMetric = Literal[
    "arrivals",
    "departures",
    "overflights",
    "total_traffic",
    "total_with_overflights",
    "visited_airports",
    "visited_airports_pct",
    "hours_flown",
]


def _get_country_by_iso(db: Session, iso_code: str) -> models.Country:
    if len(iso_code) == 2:
        country = db.execute(
            select(models.Country).where(models.Country.iso_code_2 == iso_code.upper())
        ).scalar_one_or_none()
    elif len(iso_code) == 3:
        country = db.execute(
            select(models.Country).where(models.Country.iso_code_3 == iso_code.upper())
        ).scalar_one_or_none()
    else:
        raise HTTPException(
            status_code=404,
            detail="ISO country code should have length of 2 or 3",
        )
    if country is None:
        raise HTTPException(status_code=404, detail="Country not found")
    return country


@router.get("/search/{search_term}", response_model=List[schemas.Country])
def search_countries(search_term: str, db: Session = Depends(get_db)):
    pattern = f"%{search_term}%"
    result = db.execute(
        select(models.Country)
        .where(
            or_(
                models.Country.name.ilike(pattern),
                models.Country.iso_code_2.ilike(pattern),
                models.Country.iso_code_3.ilike(pattern),
            )
        )
        .order_by(models.Country.name)
    )
    return result.scalars().all()


@router.get("/stats/top", response_model=schemas.TopNList)
def country_stats_top(
    n: int = Query(..., ge=1),
    metric: CountryTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    items = country_stats.top_countries(db, n=n, metric=metric)
    return schemas.TopNList(
        metric=metric,
        n=n,
        items=[schemas.TopNItem(**item) for item in items],
    )


@router.get("/stats/overview", response_model=List[schemas.Country])
def country_stats_overview(db: Session = Depends(get_db)):
    return country_stats.visited_countries(db)


@router.get("/{iso_code}/stats/general", response_model=schemas.CountryGeneralStats)
def country_stats_general(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)
    iso2 = country.iso_code_2

    dep_airport = aliased(models.Airport)
    arr_airport = aliased(models.Airport)

    departures = db.execute(
        select(func.count(models.Flight.id))
        .join(dep_airport, models.Flight.departure_airport_id == dep_airport.id)
        .where(dep_airport.iso_country == iso2)
    ).scalar_one()

    arrivals = db.execute(
        select(func.count(models.Flight.id))
        .join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
        .where(arr_airport.iso_country == iso2)
    ).scalar_one()

    overflights = db.execute(
        select(func.count(func.distinct(models.FlightCountrySegment.flight_id)))
        .join(models.Flight, models.FlightCountrySegment.flight_id == models.Flight.id)
        .join(dep_airport, models.Flight.departure_airport_id == dep_airport.id)
        .join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
        .where(models.FlightCountrySegment.country_id == country.id)
        .where(dep_airport.iso_country != iso2)
        .where(arr_airport.iso_country != iso2)
    ).scalar_one()

    return schemas.CountryGeneralStats(
        departures=departures,
        arrivals=arrivals,
        overflights=overflights,
    )


@router.get("/{iso_code}/stats/airports", response_model=schemas.CountryAirportStats)
def country_stats_airports(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)
    iso2 = country.iso_code_2

    airports = db.execute(
        select(models.Airport).where(models.Airport.iso_country == iso2)
    ).scalars().all()

    dep_counts = dict(
        db.execute(
            select(models.Flight.departure_airport_id, func.count(models.Flight.id))
            .join(models.Airport, models.Flight.departure_airport_id == models.Airport.id)
            .where(models.Airport.iso_country == iso2)
            .group_by(models.Flight.departure_airport_id)
        ).all()
    )
    arr_counts = dict(
        db.execute(
            select(models.Flight.arrival_airport_id, func.count(models.Flight.id))
            .join(models.Airport, models.Flight.arrival_airport_id == models.Airport.id)
            .where(models.Airport.iso_country == iso2)
            .group_by(models.Flight.arrival_airport_id)
        ).all()
    )

    visited = []
    unvisited = []
    for airport in airports:
        departed = dep_counts.get(airport.id, 0)
        arrived = arr_counts.get(airport.id, 0)
        item = schemas.CountryAirportStatItem(
            id=airport.id,
            name=airport.name,
            iata_code=airport.iata_code,
            icao_code=airport.icao_code,
            coordinates=airport.coordinates,
            departed_flights_count=departed,
            arrived_flights_count=arrived,
        )
        if departed > 0 or arrived > 0:
            visited.append(item)
        else:
            unvisited.append(item)

    return schemas.CountryAirportStats(visited=visited, unvisited=unvisited)


@router.get("/{iso_code}/stats/firs", response_model=schemas.CountryFirStats)
def country_stats_firs(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)
    iso2 = country.iso_code_2

    firs = db.execute(
        select(models.FIR).where(models.FIR.country_iso_code == iso2)
    ).scalars().all()

    flight_counts = dict(
        db.execute(
            select(
                models.FlightFirSegment.fir_id,
                func.count(func.distinct(models.FlightFirSegment.flight_id)),
            )
            .join(models.FIR, models.FlightFirSegment.fir_id == models.FIR.id)
            .where(models.FIR.country_iso_code == iso2)
            .group_by(models.FlightFirSegment.fir_id)
        ).all()
    )

    visited = []
    unvisited = []
    for fir in firs:
        count = flight_counts.get(fir.id, 0)
        item = schemas.CountryFirStatItem(
            id=fir.id,
            name=fir.name,
            icao_code=fir.icao_code,
            lower_boundary=fir.lower_boundary,
            upper_boundary=fir.upper_boundary,
            flights_count=count,
        )
        if count > 0:
            visited.append(item)
        else:
            unvisited.append(item)

    return schemas.CountryFirStats(visited=visited, unvisited=unvisited)


@router.get("/{iso_code}/stats/hours", response_model=schemas.CountryHoursStats)
def country_stats_hours(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)

    total_seconds = db.execute(
        select(
            func.coalesce(
                func.sum(
                    func.extract(
                        "epoch",
                        models.FlightCountrySegment.exit_time
                        - models.FlightCountrySegment.entry_time,
                    )
                ),
                0,
            )
        ).where(models.FlightCountrySegment.country_id == country.id)
    ).scalar_one()

    return schemas.CountryHoursStats(hours_flown=float(total_seconds) / 3600.0)


@router.get("/{iso_code}/stats/trajectories", response_model=schemas.CountryTrajectoriesStats)
def country_stats_trajectories(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)

    rows = db.execute(
        text("""
            SELECT
                f.id AS flight_id,
                ST_AsText(
                    trajectory(
                        atGeometry(
                            f.trajectory::tgeompoint,
                            c.area_simplified::geometry
                        )
                    )
                ) AS trajectory
            FROM flights f
            JOIN countries c ON c.id = :country_id
            WHERE f.trajectory IS NOT NULL
              AND c.area_simplified IS NOT NULL
              AND EXISTS (
                  SELECT 1
                  FROM flight_country_segments s
                  WHERE s.flight_id = f.id
                    AND s.country_id = c.id
              )
              AND f.trajectory::tgeompoint && stbox(c.area_simplified::geometry)
            ORDER BY f.id
        """),
        {"country_id": country.id},
    ).fetchall()

    traj_by_id = {
        row.flight_id: row.trajectory
        for row in rows
        if row.trajectory is not None
    }
    if not traj_by_id:
        return schemas.CountryTrajectoriesStats(flights=[])

    flights = db.execute(
        select(models.Flight)
        .where(models.Flight.id.in_(traj_by_id.keys()))
        .options(
            selectinload(models.Flight.departure_airport),
            selectinload(models.Flight.arrival_airport),
            selectinload(models.Flight.airline).selectinload(models.Airline.country),
            selectinload(models.Flight.plane)
            .selectinload(models.Plane.plane_type)
            .selectinload(models.PlaneTypes.manufacturer),
            selectinload(models.Flight.plane).selectinload(models.Plane.registration_country),
        )
        .order_by(models.Flight.id)
    ).scalars().all()

    return schemas.CountryTrajectoriesStats(
        flights=[
            schemas.CountryFlightTrajectory(
                flight_id=flight.id,
                callsign=flight.callsign,
                number=flight.number,
                start_time=flight.start_time,
                end_time=flight.end_time,
                departure_airport=flight.departure_airport,
                arrival_airport=flight.arrival_airport,
                airline=flight.airline,
                plane=flight.plane,
                trajectory=traj_by_id[flight.id],
            )
            for flight in flights
        ]
    )


@router.get("/{iso_code}/stats/most-common", response_model=schemas.CountryMostCommonStats)
def country_stats_most_common(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)
    iso2 = country.iso_code_2

    dep_airport = aliased(models.Airport)
    arr_airport = aliased(models.Airport)

    country_flights = (
        select(models.Flight.id.label("flight_id"))
        .join(dep_airport, models.Flight.departure_airport_id == dep_airport.id)
        .join(arr_airport, models.Flight.arrival_airport_id == arr_airport.id)
        .where(
            or_(
                dep_airport.iso_country == iso2,
                arr_airport.iso_country == iso2,
            )
        )
        .subquery()
    )

    top_type_row = db.execute(
        select(models.PlaneTypes.id, func.count(models.Flight.id).label("flight_count"))
        .join(models.Plane, models.Flight.plane_id == models.Plane.id)
        .join(models.PlaneTypes, models.Plane.plane_type_id == models.PlaneTypes.id)
        .where(models.Flight.id.in_(select(country_flights.c.flight_id)))
        .group_by(models.PlaneTypes.id)
        .order_by(func.count(models.Flight.id).desc())
        .limit(1)
    ).first()

    aircraft = None
    if top_type_row is not None:
        plane_type = db.execute(
            select(models.PlaneTypes)
            .where(models.PlaneTypes.id == top_type_row[0])
            .options(selectinload(models.PlaneTypes.manufacturer))
        ).scalar_one()
        aircraft = schemas.PlaneTypeWithCount.model_validate(
            {
                **schemas.PlaneType.model_validate(plane_type).model_dump(),
                "flight_count": top_type_row[1],
            }
        )

    top_airline_row = db.execute(
        select(models.Airline.id, func.count(models.Flight.id).label("flight_count"))
        .join(models.Flight, models.Flight.airline_id == models.Airline.id)
        .where(models.Flight.id.in_(select(country_flights.c.flight_id)))
        .group_by(models.Airline.id)
        .order_by(func.count(models.Flight.id).desc())
        .limit(1)
    ).first()

    airline = None
    if top_airline_row is not None:
        airline_obj = db.execute(
            select(models.Airline)
            .where(models.Airline.id == top_airline_row[0])
            .options(selectinload(models.Airline.country))
        ).scalar_one()
        airline = schemas.AirlineWithCount.model_validate(
            {
                **schemas.Airline.model_validate(airline_obj).model_dump(),
                "flight_count": top_airline_row[1],
            }
        )

    return schemas.CountryMostCommonStats(aircraft=aircraft, airline=airline)


@router.get("/geometry/{iso_code}", response_model=schemas.CountryWithGeometry)
def get_country_with_geometry(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)
    result = db.execute(
        select(models.Country)
        .where(models.Country.id == country.id)
        .options(selectinload(models.Country.firs))
    )
    return result.scalar_one()


@router.get("/{iso_code}", response_model=schemas.CountryWithFIRS)
def get_country_with_firs(iso_code: str, db: Session = Depends(get_db)):
    country = _get_country_by_iso(db, iso_code)
    result = db.execute(
        select(models.Country)
        .where(models.Country.id == country.id)
        .options(selectinload(models.Country.firs))
    )
    return result.scalar_one()
