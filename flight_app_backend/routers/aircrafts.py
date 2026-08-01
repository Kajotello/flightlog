from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select

import models, schemas
from deps import get_db

router = APIRouter(prefix="/aircrafts", tags=["aircrafts"])


@router.get("/plane-types/", response_model=List[schemas.PlaneType])
def get_all_plane_types(db: Session = Depends(get_db)):
    result = db.execute(
        select(models.PlaneTypes).options(selectinload(models.PlaneTypes.manufacturer))
    )
    return result.scalars().all()
