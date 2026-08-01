from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, func

import models, schemas
from deps import get_db

router = APIRouter(prefix="/aircrafts", tags=["aircrafts"])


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
