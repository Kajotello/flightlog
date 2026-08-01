from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, or_

import models, schemas
from deps import get_db

router = APIRouter(prefix="/airlines", tags=["airlines"])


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
