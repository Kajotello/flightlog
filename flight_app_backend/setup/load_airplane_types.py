import sys
import os
import csv
from sqlalchemy import insert, select
from sqlalchemy.orm import Session

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import PlaneTypes, AircraftManufacturer


def _clean(val: str | None) -> str | None:
    if val is None:
        return None
    val = val.strip()
    if not val or val in (r"\N", "\\N"):
        return None
    return val


def load_planes(filename: str, engine):
    manufacturers: dict[str, None] = {}
    plane_type_rows = []

    with open(filename, encoding='utf-8') as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            manufacturer_name = _clean(row.get('manufacturer'))
            if not manufacturer_name:
                continue
            manufacturers[manufacturer_name] = None

            plane_type_rows.append({
                "name": _clean(row.get('name')),
                "iata_code": _clean(row.get('iata')),
                "icao_code": _clean(row.get('icao')),
                "type": _clean(row.get('type')),
                "family": _clean(row.get('family')),
                "manufacturer_name": manufacturer_name,
            })

    with Session(engine) as session:
        try:
            manufacturer_payload = [{"name": name} for name in manufacturers]
            session.execute(insert(AircraftManufacturer), manufacturer_payload)
            session.flush()

            name_to_id = {
                name: mid
                for name, mid in session.execute(
                    select(AircraftManufacturer.name, AircraftManufacturer.id)
                )
            }

            airplanes_to_load = [
                {
                    "name": row["name"],
                    "iata_code": row["iata_code"],
                    "icao_code": row["icao_code"],
                    "type": row["type"],
                    "family": row["family"],
                    "manufacturer_id": name_to_id[row["manufacturer_name"]],
                }
                for row in plane_type_rows
                if row["name"]
            ]

            session.execute(insert(PlaneTypes), airplanes_to_load)
            session.commit()
            print(
                f"Successfully loaded {len(manufacturer_payload)} manufacturers "
                f"and {len(airplanes_to_load)} airplane types."
            )
        except Exception as e:
            session.rollback()
            print(f"Error loading data: {e}")
