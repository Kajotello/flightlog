import csv
import sys
import os
from sqlalchemy import create_engine, insert
from sqlalchemy.orm import Session
from geoalchemy2 import WKTElement
from shapely import wkt
from shapely.geometry import MultiPolygon, Polygon

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import Country

csv.field_size_limit(sys.maxsize)

def load_countries(file_path: str, engine):
    countries_to_load = []

    with open(file_path, mode='r', encoding='utf-8') as f:
        # Note the delimiter is ';' based on your snippet
        reader = csv.DictReader(f, delimiter=',')
        
        for row in reader:
            raw_geom = row['geometry']
            
            # 1. Parse the WKT string using shapely
            try:
                shape = wkt.loads(raw_geom)
                
                # 2. Ensure the geometry is a MultiPolygon
                if isinstance(shape, Polygon):
                    shape = MultiPolygon([shape])
                
                # 3. Convert back to WKT for GeoAlchemy2
                target_wkt = shape.wkt
            except Exception as e:
                print(f"Skipping {row['country_name']} due to geometry error: {e}")
                continue

            countries_to_load.append({
                "iso_code_3": row['ISO_code_3'],
                "iso_code_2": row['ISO_code_2'],
                "name": row['country_name'],
                "area": WKTElement(target_wkt, srid=4326)
            })

    # Bulk Insert
    with Session(engine) as session:
        try:
            session.execute(insert(Country), countries_to_load)
            session.commit()
            print(f"Successfully loaded {len(countries_to_load)} countries.")
        except Exception as e:
            session.rollback()
            print(f"Database Error: {e}")

# Usage
# engine = create_engine("postgresql://user:pass@localhost/dbname")
# load_countries('countries.csv', engine)