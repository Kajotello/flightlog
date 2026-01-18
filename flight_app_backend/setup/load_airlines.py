import csv
import sys, os
from sqlalchemy.orm import Session
from sqlalchemy import insert


sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import Airline, Base

def load_airlines(file_path: str, engine):
    with open(file_path, mode='r', encoding='utf-8') as f:
        # DictReader uses the first row as keys
        reader = csv.DictReader(f)
        airlines_to_load = []

        for row in reader:
            # Helper to convert empty strings or whitespace to None
            def clean(val):
                val = val.strip()
                return val if val else None
            new_airline = {
                "full_name": row['name'],
                "common_name": row['name'],
                "callsign": clean(row['callsign']),
                "iata_code": clean(row['IATA ']),
                "icao_code": clean(row['ICAO ']),
                "country_iso_code": row['ISO_code_2']
            }
            airlines_to_load.append(new_airline)

        with Session(engine) as session:
            try:
                session.execute(insert(Airline), airlines_to_load)
                session.commit()
                print(f"Successfully loaded {len(airlines_to_load)} airlines.")
            except Exception as e:
                session.rollback()
                print(f"Error loading data: {e}")
                