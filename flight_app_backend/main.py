from typing import List
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import text, select, or_, and_, func, column
import models, schemas, database
import json
from shapely import wkb
from shapely.geometry import Point
from datetime import timedelta
from geopy.distance import great_circle

app = FastAPI(lifespan=database.lifespan)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # Vite default dev server
        "http://localhost:3000",   # React default dev server
        "http://localhost:5174",  # Vite alternative port
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],  # Allows all headers
)

# Dependency to get DB session
def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.get("/")
def get_airport():
    return {"response": "Hello World"}


@app.get("/flights", response_model=List[schemas.Flight])
def get_flight(db: Session = Depends(get_db)):

    stmt = (
        select(
        models.Flight,
        func.st_astext(func.trajectory(models.Flight.trajectory)).label("points_data"),
        func.length(models.Flight.trajectory).label("length"),
        func.duration(models.Flight.trajectory).label("duration"),
        func.startTimestamp(models.Flight.trajectory).label("start_time"),
        func.endTimestamp(models.Flight.trajectory).label("end_time"))
    )
    results = db.execute(stmt).all()

    flights = []
    for flight_obj, points_data, length, duration, start_time, end_time in results:
        flight_obj.trajectory = points_data 
        flight_obj.length = length
        flight_obj.duration = duration.seconds
        flight_obj.start_time = start_time
        flight_obj.end_time = end_time
        flights.append(flight_obj)
        
    return flights


@app.get("/flights/id/{flight_id}", response_model=schemas.FlightWithData)
def get_flight(flight_id: int, db: Session = Depends(get_db)):

    stmt = (
        select(
        models.Flight,
        func.st_astext(func.trajectory(models.Flight.trajectory)).label("points_data"),
        func.length(models.Flight.trajectory).label("length"),
        func.duration(models.Flight.trajectory).label("duration"),
        func.astext(func.tsample(func.getZ(models.Flight.trajectory), text("'5 seconds'::interval"))).label("altitude"),
        func.astext(func.tsample(models.Flight.ground_speed_reported, text("'5 seconds'::interval"))).label("ground_speed"),
        func.astext(func.tsample(models.Flight.vertical_speed_reported, text("'5 seconds'::interval"))).label("vertical_speed"),
        func.startTimestamp(models.Flight.trajectory).label("start_time"),
        func.endTimestamp(models.Flight.trajectory).label("end_time"))
    ).where(models.Flight.id == flight_id)
    result = db.execute(stmt).one()

    # get country flown over
    sql = text("""
            SELECT 
                c.id,
                c.name,
                c.iso_code_2,
                c.iso_code_3,
                lower(p) AS entry_time,
                upper(p) AS exit_time
            FROM 
                flights f, 
                countries c,
                LATERAL unnest(spans(getTime(atGeometry(f.trajectory::tgeompoint, c.area_simplified::geometry)))) AS p
            WHERE f.trajectory::tgeompoint && stbox(c.area_simplified::geometry) AND f.id=:id ORDER BY entry_time;
        """)
    results = db.execute(sql, {"id": flight_id}).fetchall()
    structures_res = list()
    for (country_id, country_name, iso_code2, iso_code3, start, end) in results:
        if structures_res and start - structures_res[-1]['end'] < timedelta(seconds=5):
            if structures_res[-1]['country']['id'] == country_id:
                structures_res[-1]['country']['end'] = end
                continue
            else:
                start = structures_res[-1]['end'] 
        
        
        structures_res.append(
            {
                'start': start,
                'end': end,
                'country': {
                    'id': country_id, 
                    'name': country_name,
                    'iso_code_2': iso_code2,
                    'iso_code_3': iso_code3
                }
            }
        )

    flight_obj, points_data, length, duration, altitude, ground_speed, vertical_speed, start_time, end_time = result
    flight_obj.trajectory = points_data 
    flight_obj.length = length
    flight_obj.duration = duration.seconds
    flight_obj.ground_speed_reported = ground_speed
    flight_obj.vertical_speed_reported = vertical_speed
    flight_obj.start_time = start_time
    flight_obj.end_time = end_time
    flight_obj.altitude = altitude
    flight_obj.countries_flown = structures_res
        
    return flight_obj


@app.post("/flights/add")
def create_flight(flight_data: schemas.FlightCreate, db: Session = Depends(get_db)):
# 1. Create the SQLAlchemy model instance
    new_flight = models.Flight(
        callsign=flight_data.callsign,
        trajectory=flight_data.trajectory,
        ground_speed_reported=flight_data.ground_speed_reported,
        vertical_speed_reported=flight_data.vertical_speed_reported,
        track_reported=flight_data.track_reported,
        departure_runway_id=flight_data.departure_runway_id,
        arrival_runway_id=flight_data.arrival_runway_id
    )
    
    try:
        db.add(new_flight)
        db.commit()
        db.refresh(new_flight) # Gets the generated ID
        return {'response': 'OK'}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Database error: {str(e)}")


# GET airports
@app.get("/airports/id/{id}", response_model=schemas.Airport)
def get_airport_by_id(id: int, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.id == id).options(selectinload(models.Airport.runways))
    )
    return result.scalar_one()

@app.get("/airports/iata/{iata_code}", response_model=schemas.Airport)
def get_airport_by_iata_code(iata_code: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.iata_code == iata_code).options(selectinload(models.Airport.runways))
    )
    return result.scalar_one()

@app.get("/airports/icao/{icao_code}", response_model=schemas.Airport)
def get_airport_by_icao_code(icao_code: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.icao_code == icao_code).options(selectinload(models.Airport.runways))
    )
    return result.scalar_one()

@app.get("/airports/country/{country_iso}", response_model=List[schemas.Airport])
def get_airport_by_country(country_iso: str, db: Session = Depends(get_db)):
    result = db.execute(
        select(models.Airport).where(models.Airport.iso_country == country_iso).options(selectinload(models.Airport.runways))
    )
    return result.scalars().all()

@app.get("/airports/serach/{serach_term}", response_model=List[schemas.Airport])
def get_airport_search(search_term: str, db: Session = Depends(get_db)):
    pattern = f"%{search_term}%"
    result = db.execute(
        select(models.Airport)
        .where(
            or_(
                models.Airport.name.ilike(pattern),
                models.Airport.keywords.ilike(pattern)
            )
        )
        .options(selectinload(models.Airport.runways))
    )
    return result.scalars().all()


# GET all_flights
# GET flight by id
# POST create flight
# GET serach flight
# GET crossed countries

@app.get("/runway/{airport_code}/{identity}", response_model=schemas.Runway)
def get_country_iso_code(airport_code: str, identity: str, db: Session = Depends(get_db)):
    if len(airport_code) == 3:
        result = db.execute(
            select(models.Runway)
            .join(models.Runway.airport)
            .where(
                and_ (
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
                and_ (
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


@app.get("/country/geometry/{iso_code}", response_model=schemas.CountryWithGeometry)
def get_country_iso_code(iso_code: str, db: Session = Depends(get_db)):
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

# GET countries
@app.get("/country/{iso_code}", response_model=schemas.CountryWithFIRS)
def get_country_iso_code(iso_code: str, db: Session = Depends(get_db)):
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


# GET plane types
@app.get("/plane-types/", response_model=List[schemas.PlaneType])
def get_all_plane_types(db: Session = Depends(get_db)):

    result = db.execute(
        select(models.PlaneTypes).options(selectinload(models.PlaneTypes.manufacturer))
    )

    return result.scalars().all()


# GET airlines
@app.get("/airlines/", response_model=List[schemas.Airline])
def get_all_airlines(db: Session = Depends(get_db)):

    result = db.execute(
        select(models.Airline)
    )

    return result.scalars().all()