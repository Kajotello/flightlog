import csv
import sys
import os
from sqlalchemy import insert
from sqlalchemy.orm import Session
from geoalchemy2 import WKTElement
from shapely import wkt
from shapely.geometry import MultiPolygon, Polygon, GeometryCollection

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from models import Country

csv.field_size_limit(sys.maxsize)


def _as_multipolygon(shape):
    """Normalize Polygon / MultiPolygon / GeometryCollection to MultiPolygon."""
    if shape is None or shape.is_empty:
        raise ValueError("empty geometry")
    if isinstance(shape, MultiPolygon):
        return shape
    if isinstance(shape, Polygon):
        return MultiPolygon([shape])
    if isinstance(shape, GeometryCollection):
        polys = [g for g in shape.geoms if isinstance(g, Polygon)]
        if not polys:
            raise ValueError(f"no polygons in {type(shape).__name__}")
        return MultiPolygon(polys)
    raise ValueError(f"unsupported geometry type: {type(shape).__name__}")


def _parse_polygon_wkt(raw: str | None):
    if raw is None:
        return None
    raw = raw.strip()
    if not raw:
        return None
    return _as_multipolygon(wkt.loads(raw))


def load_countries(file_path: str, engine):
    countries_to_load = []

    with open(file_path, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f, delimiter=',')

        for row in reader:
            name = row['country_name']
            try:
                shape = _parse_polygon_wkt(row['geometry'])
                if shape is None:
                    raise ValueError("geometry is empty")

                shape_simplified = _parse_polygon_wkt(row.get("geometry_simplified"))
                if shape_simplified is None:
                    # Taiwan / Western Sahara: simplified column blank — reuse full geom
                    shape_simplified = shape
                    print(f"Warning: {name} missing geometry_simplified; using full geometry")

                countries_to_load.append({
                    "iso_code_3": row['ISO_code_3'],
                    "iso_code_2": row['ISO_code_2'],
                    "name": name,
                    "area": WKTElement(shape.wkt, srid=4326),
                    "area_simplified": WKTElement(shape_simplified.wkt, srid=4326),
                })
            except Exception as e:
                print(f"Skipping {name} due to geometry error: {e}")
                continue

    with Session(engine) as session:
        try:
            session.execute(insert(Country), countries_to_load)
            session.commit()
            print(f"Successfully loaded {len(countries_to_load)} countries.")
        except Exception as e:
            session.rollback()
            print(f"Database Error: {e}")
