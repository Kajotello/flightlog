from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, or_

import models, schemas
from deps import get_db
from services import flight_stats

router = APIRouter(prefix="/airlines", tags=["airlines"])

FleetTopMetric = Literal["flights", "duration_seconds", "distance_m"]


@router.get("/", response_model=List[schemas.Airline])
def get_all_airlines(db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airline).options(selectinload(models.Airline.country))
    )
    return result.scalars().all()


@router.get("/search/{search_term}", response_model=List[schemas.Airline])
def search_airlines(search_term: str, db: Session = Depends(get_db)):
    pattern = f"%{search_term}%"
    result = db.execute(
        select(models.Airline)
        .where(
            or_(
                models.Airline.full_name.ilike(pattern),
                models.Airline.common_name.ilike(pattern),
                models.Airline.iata_code.ilike(pattern),
                models.Airline.icao_code.ilike(pattern),
            )
        )
        .options(selectinload(models.Airline.country))
        .order_by(models.Airline.common_name)
    )
    return result.scalars().all()


@router.get("/stats/top", response_model=schemas.TopNList)
def airlines_stats_top(
    n: int = Query(..., ge=1),
    metric: FleetTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    items = flight_stats.top_airlines(db, n=n, metric=metric)
    return schemas.TopNList(
        metric=metric,
        n=n,
        items=[schemas.TopNItem(**item) for item in items],
    )


@router.get("/stats/overview", response_model=List[schemas.Airline])
def airlines_stats_overview(db: Session = Depends(get_db)):
    return flight_stats.overview_airlines(db)


@router.get("/{airline_id}/stats/summary", response_model=schemas.FlightActivitySummary)
def airline_stats_summary(airline_id: int, db: Session = Depends(get_db)):
    airline = db.get(models.Airline, airline_id)
    if airline is None:
        raise HTTPException(status_code=404, detail="Airline not found")
    totals = flight_stats.compute_activity_totals(
        db, flight_stats.flight_ids_for_airline(db, airline_id)
    )
    return schemas.FlightActivitySummary(
        flights_count=totals.flights_count,
        total_distance_m=totals.total_distance_m,
        total_duration_seconds=totals.total_duration_seconds,
    )
