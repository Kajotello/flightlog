from typing import List, Literal
from urllib.parse import unquote

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, func

import models, schemas
from deps import get_db
from services import flight_stats

router = APIRouter(prefix="/aircrafts", tags=["aircrafts"])

FleetTopMetric = Literal["flights", "duration_seconds", "distance_m"]


@router.get("/plane-types/", response_model=List[schemas.PlaneType])
def get_all_plane_types(db: Session = Depends(get_db)):
    result = db.execute(
        select(models.PlaneTypes).options(selectinload(models.PlaneTypes.manufacturer))
    )
    return result.scalars().all()


@router.get("/registration/{registration}", response_model=schemas.Plane)
def get_aircraft_by_registration(registration: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Plane)
        .where(func.upper(models.Plane.registration) == registration.strip().upper())
        .options(
            selectinload(models.Plane.plane_type).selectinload(models.PlaneTypes.manufacturer),
            selectinload(models.Plane.registration_country),
        )
    ).scalar_one_or_none()
    if result is None:
        raise HTTPException(status_code=404, detail="Aircraft not found")
    return result


def _require_manufacturer(db: Session, manufacturer_id: int) -> models.AircraftManufacturer:
    obj = db.get(models.AircraftManufacturer, manufacturer_id)
    if obj is None:
        raise HTTPException(status_code=404, detail="Manufacturer not found")
    return obj


def _require_type_name(db: Session, type_name: str) -> str:
    type_name = unquote(type_name).strip()
    exists = db.execute(
        select(models.PlaneTypes.id)
        .where(func.lower(models.PlaneTypes.type) == type_name.lower())
        .limit(1)
    ).scalar_one_or_none()
    if exists is None:
        raise HTTPException(status_code=404, detail="Aircraft type group not found")
    return type_name


def _require_family_name(db: Session, family_name: str) -> str:
    family_name = unquote(family_name).strip()
    exists = db.execute(
        select(models.PlaneTypes.id)
        .where(func.lower(models.PlaneTypes.family) == family_name.lower())
        .limit(1)
    ).scalar_one_or_none()
    if exists is None:
        raise HTTPException(status_code=404, detail="Aircraft family not found")
    return family_name


def _require_plane_type(db: Session, plane_type_id: int) -> models.PlaneTypes:
    obj = db.get(models.PlaneTypes, plane_type_id)
    if obj is None:
        raise HTTPException(status_code=404, detail="Plane type not found")
    return obj


def _require_plane(db: Session, plane_id: int) -> models.Plane:
    obj = db.get(models.Plane, plane_id)
    if obj is None:
        raise HTTPException(status_code=404, detail="Aircraft not found")
    return obj


def _summary_response(db: Session, flight_ids: list[int]) -> schemas.FlightActivitySummary:
    totals = flight_stats.compute_activity_totals(db, flight_ids)
    return schemas.FlightActivitySummary(
        flights_count=totals.flights_count,
        total_distance_m=totals.total_distance_m,
        total_duration_seconds=totals.total_duration_seconds,
    )


def _subtypes_response(db: Session, buckets) -> schemas.SubtypeStatsList:
    items = flight_stats.summarize_subtype_buckets(db, buckets)
    return schemas.SubtypeStatsList(items=[schemas.SubtypeStatsItem(**item) for item in items])


@router.get(
    "/manufacturers/{manufacturer_id}/stats/summary",
    response_model=schemas.FlightActivitySummary,
)
def manufacturer_stats_summary(manufacturer_id: int, db: Session = Depends(get_db)):
    _require_manufacturer(db, manufacturer_id)
    return _summary_response(db, flight_stats.flight_ids_for_manufacturer(db, manufacturer_id))


@router.get(
    "/manufacturers/{manufacturer_id}/stats/subtypes",
    response_model=schemas.SubtypeStatsList,
)
def manufacturer_stats_subtypes(manufacturer_id: int, db: Session = Depends(get_db)):
    _require_manufacturer(db, manufacturer_id)
    return _subtypes_response(
        db, flight_stats.subtype_buckets_for_manufacturer(db, manufacturer_id)
    )


@router.get("/types/stats/summary", response_model=schemas.FlightActivitySummary)
def type_group_stats_summary(name: str, db: Session = Depends(get_db)):
    type_name = _require_type_name(db, name)
    return _summary_response(db, flight_stats.flight_ids_for_type_name(db, type_name))


@router.get("/types/stats/subtypes", response_model=schemas.SubtypeStatsList)
def type_group_stats_subtypes(name: str, db: Session = Depends(get_db)):
    type_name = _require_type_name(db, name)
    return _subtypes_response(db, flight_stats.subtype_buckets_for_type_name(db, type_name))


@router.get("/families/stats/summary", response_model=schemas.FlightActivitySummary)
def family_stats_summary(name: str, db: Session = Depends(get_db)):
    family_name = _require_family_name(db, name)
    return _summary_response(db, flight_stats.flight_ids_for_family(db, family_name))


@router.get("/families/stats/subtypes", response_model=schemas.SubtypeStatsList)
def family_stats_subtypes(name: str, db: Session = Depends(get_db)):
    family_name = _require_family_name(db, name)
    return _subtypes_response(db, flight_stats.subtype_buckets_for_family(db, family_name))


@router.get(
    "/plane-types/{plane_type_id}/stats/summary",
    response_model=schemas.FlightActivitySummary,
)
def plane_type_stats_summary(plane_type_id: int, db: Session = Depends(get_db)):
    _require_plane_type(db, plane_type_id)
    return _summary_response(db, flight_stats.flight_ids_for_plane_type(db, plane_type_id))


@router.get(
    "/plane-types/{plane_type_id}/stats/subtypes",
    response_model=schemas.SubtypeStatsList,
)
def plane_type_stats_subtypes(plane_type_id: int, db: Session = Depends(get_db)):
    _require_plane_type(db, plane_type_id)
    return _subtypes_response(
        db, flight_stats.subtype_buckets_for_plane_type(db, plane_type_id)
    )


@router.get("/planes/{plane_id}/stats/summary", response_model=schemas.FlightActivitySummary)
def plane_stats_summary(plane_id: int, db: Session = Depends(get_db)):
    _require_plane(db, plane_id)
    return _summary_response(db, flight_stats.flight_ids_for_plane(db, plane_id))


def _fleet_top_response(metric: str, n: int, items: list[dict]) -> schemas.TopNList:
    return schemas.TopNList(
        metric=metric,
        n=n,
        items=[schemas.TopNItem(**item) for item in items],
    )


@router.get("/manufacturers/stats/overview", response_model=List[schemas.AircraftManufacturer])
def manufacturers_stats_overview(db: Session = Depends(get_db)):
    return flight_stats.overview_manufacturers(db)


@router.get("/types/stats/overview", response_model=List[schemas.NamedGroup])
def types_stats_overview(db: Session = Depends(get_db)):
    return [schemas.NamedGroup(name=n) for n in flight_stats.overview_type_groups(db)]


@router.get("/families/stats/overview", response_model=List[schemas.NamedGroup])
def families_stats_overview(db: Session = Depends(get_db)):
    return [schemas.NamedGroup(name=n) for n in flight_stats.overview_families(db)]


@router.get("/plane-types/stats/overview", response_model=List[schemas.PlaneType])
def plane_types_stats_overview(db: Session = Depends(get_db)):
    return flight_stats.overview_plane_types(db)


@router.get("/planes/stats/overview", response_model=List[schemas.Plane])
def planes_stats_overview(db: Session = Depends(get_db)):
    return flight_stats.overview_planes(db)


@router.get("/manufacturers/stats/top", response_model=schemas.TopNList)
def manufacturers_stats_top(
    n: int = Query(..., ge=1),
    metric: FleetTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    return _fleet_top_response(metric, n, flight_stats.top_manufacturers(db, n, metric))


@router.get("/types/stats/top", response_model=schemas.TopNList)
def types_stats_top(
    n: int = Query(..., ge=1),
    metric: FleetTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    return _fleet_top_response(metric, n, flight_stats.top_type_groups(db, n, metric))


@router.get("/families/stats/top", response_model=schemas.TopNList)
def families_stats_top(
    n: int = Query(..., ge=1),
    metric: FleetTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    return _fleet_top_response(metric, n, flight_stats.top_families(db, n, metric))


@router.get("/plane-types/stats/top", response_model=schemas.TopNList)
def plane_types_stats_top(
    n: int = Query(..., ge=1),
    metric: FleetTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    return _fleet_top_response(metric, n, flight_stats.top_plane_types(db, n, metric))


@router.get("/planes/stats/top", response_model=schemas.TopNList)
def planes_stats_top(
    n: int = Query(..., ge=1),
    metric: FleetTopMetric = Query(...),
    db: Session = Depends(get_db),
):
    return _fleet_top_response(metric, n, flight_stats.top_planes(db, n, metric))
