from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import select

import models, schemas
from deps import get_db

router = APIRouter(prefix="/airlines", tags=["airlines"])


@router.get("/", response_model=List[schemas.Airline])
def get_all_airlines(db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airline)
    )
    return result.scalars().all()
