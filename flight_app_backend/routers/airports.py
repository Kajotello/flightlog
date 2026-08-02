from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, or_, and_

import models, schemas
from deps import get_db
from services import airport_stats

router = APIRouter(prefix="/airports", tags=["airports"])
runway_router = APIRouter(tags=["airports"])

AirportRole = Literal["departure", "arrival", "both"]


def _get_airport_or_404(db: Session, airport_id: int) -> models.Airport:
    airport = airport_stats.get_airport(db, airport_id)
    if airport is None:
        raise HTTPException(status_code=404, detail="Airport not found")
    return airport


def _airline_with_count(airline: models.Airline, flight_count: int) -> schemas.AirlineWithCount:
    return schemas.AirlineWithCount(
        **schemas.Airline.model_validate(airline).model_dump(),
        flight_count=flight_count,
    )


def _country_with_count(country: models.Country, flight_count: int) -> schemas.CountryWithCount:
    return schemas.CountryWithCount(
        **schemas.Country.model_validate(country).model_dump(),
        flight_count=flight_count,
    )


def _plane_type_with_count(
    plane_type: models.PlaneTypes, flight_count: int
) -> schemas.PlaneTypeWithCount:
    return schemas.PlaneTypeWithCount(
        **schemas.PlaneType.model_validate(plane_type).model_dump(),
        flight_count=flight_count,
    )


@router.get("/id/{id}", response_model=schemas.Airport)
def get_airport_by_id(id: int, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.id == id).options(selectinload(models.Airport.runways))
    )
    return result.scalar_one()


@router.get("/iata/{iata_code}", response_model=schemas.Airport)
def get_airport_by_iata_code(iata_code: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.iata_code == iata_code).options(selectinload(models.Airport.runways))
    )
    return result.scalar_one()


@router.get("/icao/{icao_code}", response_model=schemas.Airport)
def get_airport_by_icao_code(icao_code: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.icao_code == icao_code).options(selectinload(models.Airport.runways))
    )
    return result.scalar_one()


@router.get("/country/{country_iso}", response_model=List[schemas.Airport])
def get_airport_by_country(country_iso: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.iso_country == country_iso).options(selectinload(models.Airport.runways))
    )
    return result.scalars().all()


@router.get("/serach/{serach_term}", response_model=List[schemas.Airport])
def get_airport_search(serach_term: str, db: Session = Depends(get_db)):
    pattern = f"%{serach_term}%"
    result = db.execute(
        select(models.Airport)
        .where(
            or_(
                models.Airport.name.ilike(pattern),
                models.Airport.keywords.ilike(pattern),
                models.Airport.iata_code.ilike(pattern),
                models.Airport.icao_code.ilike(pattern),
            )
        )
        .options(selectinload(models.Airport.runways))
    )
    return result.scalars().all()


@router.get("/{airport_id}/stats/general", response_model=schemas.AirportGeneralStats)
def airport_stats_general(airport_id: int, db: Session = Depends(get_db)):
    _get_airport_or_404(db, airport_id)
    return schemas.AirportGeneralStats(**airport_stats.general_stats(db, airport_id))


@router.get("/{airport_id}/stats/runways", response_model=schemas.AirportRunwayStats)
def airport_stats_runways(airport_id: int, db: Session = Depends(get_db)):
    _get_airport_or_404(db, airport_id)
    items = []
    for row in airport_stats.runway_stats(db, airport_id):
        base = schemas.Runway.model_validate(row["runway"]).model_dump()
        items.append(
            schemas.AirportRunwayStatItem(
                **base,
                takeoff_count=row["takeoff_count"],
                landing_count=row["landing_count"],
                usage=row["usage"],
            )
        )
    return schemas.AirportRunwayStats(runways=items)


@router.get("/{airport_id}/stats/destinations", response_model=schemas.AirportDestinationStats)
def airport_stats_destinations(airport_id: int, db: Session = Depends(get_db)):
    airport = _get_airport_or_404(db, airport_id)
    destinations = [
        schemas.AirportDestinationItem(
            airport=schemas.AirportBase.model_validate(row["airport"]),
            azimuth_deg=row["azimuth_deg"],
            distance_m=row["distance_m"],
        )
        for row in airport_stats.destination_stats(db, airport)
    ]
    return schemas.AirportDestinationStats(destinations=destinations)


@router.get("/{airport_id}/stats/most-common", response_model=schemas.AirportMostCommonStats)
def airport_stats_most_common(
    airport_id: int,
    k: int = Query(..., ge=1),
    db: Session = Depends(get_db),
):
    _get_airport_or_404(db, airport_id)
    data = airport_stats.most_common(db, airport_id, k)
    return schemas.AirportMostCommonStats(
        airlines=[
            _airline_with_count(row["airline"], row["flight_count"])
            for row in data["airlines"]
        ],
        countries=[
            _country_with_count(row["country"], row["flight_count"])
            for row in data["countries"]
        ],
        aircraft_types=[
            _plane_type_with_count(row["plane_type"], row["flight_count"])
            for row in data["aircraft_types"]
        ],
    )


@router.get("/{airport_id}/stats/flights", response_model=List[schemas.Flight])
def airport_stats_flights(
    airport_id: int,
    role: AirportRole = Query(...),
    db: Session = Depends(get_db),
):
    _get_airport_or_404(db, airport_id)
    return airport_stats.list_flights(db, airport_id, role)


@router.get(
    "/{airport_id}/stats/flights/by-month",
    response_model=schemas.AirportFlightMonthStats,
)
def airport_stats_flights_by_month(
    airport_id: int,
    role: AirportRole = Query(...),
    db: Session = Depends(get_db),
):
    _get_airport_or_404(db, airport_id)
    return schemas.AirportFlightMonthStats(
        buckets=[
            schemas.AirportFlightMonthBucket(**b)
            for b in airport_stats.flights_by_month(db, airport_id, role)
        ]
    )


@router.get(
    "/{airport_id}/stats/flights/by-hour",
    response_model=schemas.AirportFlightHourStats,
)
def airport_stats_flights_by_hour(
    airport_id: int,
    role: AirportRole = Query(...),
    db: Session = Depends(get_db),
):
    _get_airport_or_404(db, airport_id)
    return schemas.AirportFlightHourStats(
        buckets=[
            schemas.AirportFlightHourBucket(**b)
            for b in airport_stats.flights_by_hour(db, airport_id, role)
        ]
    )


@router.get(
    "/{airport_id}/stats/flights/by-day-hour",
    response_model=schemas.AirportFlightDayHourStats,
)
def airport_stats_flights_by_day_hour(
    airport_id: int,
    role: AirportRole = Query(...),
    db: Session = Depends(get_db),
):
    _get_airport_or_404(db, airport_id)
    return schemas.AirportFlightDayHourStats(
        buckets=[
            schemas.AirportFlightDayHourBucket(**b)
            for b in airport_stats.flights_by_day_hour(db, airport_id, role)
        ]
    )


@runway_router.get("/runway/{airport_code}/{identity}", response_model=schemas.Runway)
def get_runway(airport_code: str, identity: str, db: Session = Depends(get_db)):
    if len(airport_code) == 3:
        result = db.execute(
            select(models.Runway)
            .join(models.Runway.airport)
            .where(
                and_(
                    or_(
                        models.Runway.he_ident == identity,
                        models.Runway.le_ident == identity,
                    ),
                    models.Airport.iata_code == airport_code
                )
            )
        )

    elif len(airport_code) == 4:
        result = db.execute(
            select(models.Runway)
            .join(models.Runway.airport)
            .where(
                and_(
                    or_(
                        models.Runway.he_ident == identity,
                        models.Runway.le_ident == identity,
                    ),
                    models.Airport.icao_code == airport_code
                )
            )
        )

    else:
        raise HTTPException(status_code=404, details='Airport code should have length of 3 or 4')
    return result.scalar_one()
