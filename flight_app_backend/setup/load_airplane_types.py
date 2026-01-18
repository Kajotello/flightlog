import sys
import os
import csv
from sqlalchemy import create_engine, insert, String, ForeignKey
from sqlalchemy.orm import Session
from geoalchemy2 import Geography, WKTElement
from typing import List, Optional

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import PlaneTypes, Base

def load_planes(filename: str, engine):
    airplanes_to_load = []
    with open(filename) as fh:
        reader = csv.reader(fh)

        for row in reader:
            # Handle the \N null representation
            # row[0] = name, row[1] = iata, row[2] = icao
            processed_row = [None if col == r"\N" or col == "\\N" else col for col in row]
            
            new_plane = {
                "name": processed_row[0],
                "iata_code": processed_row[1],
                "icao_code": processed_row[2]
            }
            airplanes_to_load.append(new_plane)
        
    with Session(engine) as session:
        try:
            session.execute(insert(PlaneTypes), airplanes_to_load)
            session.commit()
            print(f"Successfully loaded {len(airplanes_to_load)} airplane types.")
        except Exception as e:
            session.rollback()
            print(f"Error loading data: {e}")