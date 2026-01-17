import sys
import os
import csv
from sqlalchemy import create_engine, insert, String, ForeignKey
from sqlalchemy.orm import Session
from geoalchemy2 import Geography, WKTElement
from typing import List, Optional

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import Airport, Base

def load_airports(file_path: str, engine):
    airports_to_load = []

    with open(file_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        
        for row in reader:
            # Handle coordinates: WKT format is 'POINT(long lat)'
            # Note: Longitude comes first in WKT
            lon = row['longitude_deg']
            lat = row['latitude_deg']
            point = f'POINT({lon} {lat})' if lon and lat else None

            # Map CSV columns to Model attributes
            airport_data = {
                "id": int(row['id']),
                "name": row['name'],
                "coordinates": WKTElement(point, srid=4326) if point else None,
                "continent": row['continent'],
                "iso_country": row['iso_country'],
                "iso_region": row['iso_region'],
                "municipality": row['municipality'],
                "icao_code": row['icao_code'] if row['icao_code'] else 'XXXX',
                "iata_code": row['iata_code'][:3] if row['iata_code'] else 'XXX',
                "wikipedia_link": row['wikipedia_link'] if row['wikipedia_link'] else None,
                "keywords": row['keywords'] if row['keywords'] else None,
            }
            airports_to_load.append(airport_data)

    # Bulk Insert for better performance
    with Session(engine) as session:
        try:
            session.execute(insert(Airport), airports_to_load)
            session.commit()
            print(f"Successfully loaded {len(airports_to_load)} airports.")
        except Exception as e:
            session.rollback()
            print(f"Error loading data: {e}")
