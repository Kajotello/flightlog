from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

import models, schemas
from deps import get_db

router = APIRouter(prefix="/country", tags=["countries"])


@router.get("/geometry/{iso_code}", response_model=schemas.CountryWithGeometry)
def get_country_with_geometry(iso_code: str, db: Session = Depends(get_db)):
    if len(iso_code) == 2:
        result = db.execute(
            select(models.Country).where(models.Country.iso_code_2 == iso_code).options(selectinload(models.Country.firs))
        )
    elif len(iso_code) == 3:
        result = db.execute(
            select(models.Country).where(models.Country.iso_code_3 == iso_code).options(selectinload(models.Country.firs))
        )
    else:
        raise HTTPException(status_code=404, details='ISO country code should have length of 2 or 3')
    return result.scalar_one()


@router.get("/{iso_code}", response_model=schemas.CountryWithFIRS)
def get_country_with_firs(iso_code: str, db: Session = Depends(get_db)):
    if len(iso_code) == 2:
        result = db.execute(
            select(models.Country).where(models.Country.iso_code_2 == iso_code).options(selectinload(models.Country.firs))
        )
    elif len(iso_code) == 3:
        result = db.execute(
            select(models.Country).where(models.Country.iso_code_3 == iso_code).options(selectinload(models.Country.firs))
        )
    else:
        raise HTTPException(status_code=404, details='ISO country code should have length of 2 or 3')
    return result.scalar_one()
