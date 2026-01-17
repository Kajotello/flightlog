import csv
import sys
import os
from sqlalchemy import insert
from sqlalchemy.orm import Session
from geoalchemy2 import WKTElement

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import Runway  # Absolute import

def load_runways(file_path: str, engine):
    runways_to_load = []

    with open(file_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        
        for row in reader:
            # Helper to create WKT Point strings: POINT(long lat)
            def make_point(lat_key, lon_key):
                lat = row.get(lat_key)
                lon = row.get(lon_key)
                if lat and lon:
                    return WKTElement(f"POINT({lon} {lat})", srid=4326)
                
                ## TODO IMPORTANT !!!!!!!!!!! - to replace in the future
                return WKTElement(f"POINT({0} {0})", srid=4326)

            runway_data = {
                "id": int(row['id']),
                "length": float(row['length_ft']) if row['length_ft'] else 0.0,
                "width": float(row['width_ft']) if row['width_ft'] else 0.0,
                "surface": row['surface'] if row['surface'] else 'UNKN',
                "is_lighted": row['lighted'] == '1',
                
                # Low End (LE) Data
                "le_ident": row['le_ident'],
                "le_coordinates": make_point('le_latitude_deg', 'le_longitude_deg'),
                "le_heading": float(row['le_heading_degT']) if row['le_heading_degT'] else 0.0,
                "le_displaced_threshold": float(row['le_displaced_threshold_ft']) if row['le_displaced_threshold_ft'] else None,

                # High End (HE) Data
                "he_ident": row['he_ident'],
                "he_coordinates": make_point('he_latitude_deg', 'he_longitude_deg'),
                "he_heading": float(row['he_heading_degT']) if row['he_heading_degT'] else 0.0,
                "he_displaced_threshold": float(row['he_displaced_threshold_ft']) if row['he_displaced_threshold_ft'] else None,

                "airport_id": int(row['airport_ref'])
            }
            runways_to_load.append(runway_data)

    with Session(engine) as session:
        try:
            session.execute(insert(Runway), runways_to_load)
            session.commit()
            print(f"Successfully loaded {len(runways_to_load)} runways.")
        except Exception as e:
            session.rollback()
            print(f"Database Error: {e}")