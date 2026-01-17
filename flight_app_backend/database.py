from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from pymeos import pymeos_initialize, pymeos_finalize
from contextlib import asynccontextmanager
from fastapi import FastAPI

SQLALCHEMY_DATABASE_URL = "postgresql://postgres:mysecretpassword@localhost:25432/mobilitydb"

engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize MEOS
    pymeos_initialize()
    yield
    # Shutdown: Clean up
    pymeos_finalize()