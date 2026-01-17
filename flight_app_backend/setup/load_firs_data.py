import csv
import sys
import os
from sqlalchemy import insert
from sqlalchemy.orm import Session
from geoalchemy2 import WKTElement
from shapely import wkt, ops
from shapely.geometry import MultiPolygon, Polygon

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import FIR

# Ensure CSV can handle large geometry strings
csv.field_size_limit(sys.maxsize)

def load_firs(file_path: str, engine):
    firs_to_load = []

    with open(file_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        
        for row in reader:
            raw_geom = row['geometry']
            
            try:
                # 1. Parse WKT
                shape = wkt.loads(raw_geom)
                
                # 2. Strip Z-dimension (PostGIS Geography columns are typically 2D)
                if shape.has_z:
                    shape = ops.transform(lambda x, y, z=None: (x, y), shape)
                
                # 3. Ensure MultiPolygon
                if isinstance(shape, Polygon):
                    shape = MultiPolygon([shape])
                
                target_wkt = shape.wkt
            except Exception as e:
                print(f"Skipping FIR {row.get('FIR_name')} due to geometry error: {e}")
                continue

            firs_to_load.append({
                "icao_code": row['FIR_name'],
                "name": row['AV_NAME'],
                "country_iso_code": row['country_ISO'],
                "area": WKTElement(target_wkt, srid=4326),
                "lower_boundary": row['MIN_FLIGHT'], 
                "upper_boundary": row['MAX_FLIGHT'] 
            })

    with Session(engine) as session:
        try:
            session.execute(insert(FIR), firs_to_load)
            session.commit()
            print(f"Successfully loaded {len(firs_to_load)} FIRs.")
        except Exception as e:
            session.rollback()
            print(f"Database Error: {e}")