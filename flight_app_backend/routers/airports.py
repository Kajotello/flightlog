from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, or_, and_

import models, schemas
from deps import get_db

router = APIRouter(prefix="/airports", tags=["airports"])
runway_router = APIRouter(tags=["airports"])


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
