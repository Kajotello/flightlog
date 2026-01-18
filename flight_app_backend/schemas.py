from typing import List, Optional, Annotated, Any
from pydantic import BaseModel, ConfigDict, BeforeValidator, field_validator
from datetime import datetime, timedelta
from geoalchemy2.shape import to_shape
import shapely
import binascii

# Helper to convert Geography objects to a simple list or dict
def validate_geography(v):
    if v is None:
        return None
    # If it's a GeoAlchemy object, convert to a shapely object/coordinates
    try:
        shape = to_shape(v)
        return {"lat": shape.y, "lng": shape.x}
    except Exception:
        return v


def validate_spatial(v: Any) -> Any:
    if v is None:
        return None
    try:
        # Converts GeoAlchemy2/WKB to a Shapely object, then to a GeoJSON dict
        shape = to_shape(v)
        return shapely.geometry.mapping(shape)
    except Exception:
        return v

# Reusable type for MultiPolygon or Point data


# A reusable type for your coordinates
GeoPoint = Annotated[dict, BeforeValidator(validate_geography)]
GeoJSON = Annotated[dict, BeforeValidator(validate_spatial)]

# Helper to convert TGeogPoint (temporal geography point) to time-series coordinates
# def validate_trajectory(v: Any) -> Any:
#     if v is None:
#         return None
#     try:
#         # TGeogPoint might be stored as a string or custom type
#         # If it's already a string (JSON or WKT format), try to parse it
#         if isinstance(v, str):
#             # Try to parse as JSON first (if it's a JSON string with time-series data)
#             try:
#                 import json
#                 parsed = json.loads(v)
#                 if isinstance(parsed, list):
#                     # If it's a list of coordinates with timestamps
#                     return parsed
#                 elif isinstance(parsed, dict) and 'coordinates' in parsed:
#                     # If it's a GeoJSON-like structure
#                     return parsed
#             except (json.JSONDecodeError, ValueError):
#                 pass
            
#             # Try to parse MobilityDB temporal sequence format
#             # Format: WKB_HEX@timestamp, WKB_HEX@timestamp, ...
#             # Example: 01010000A0E6100000DC291DACFF33264037C30DF8FC184E400000000000000000@2025-12-09 19:55:49+00, ...
#             import re
#             from shapely import wkb
            
#             # Check if it's a MobilityDB sequence format (contains @ and WKB hex)
#             if '@' in v and len(v) > 20:  # Likely WKB format
#                 try:
#                     coords = []
#                     # Split by comma to get individual point@timestamp pairs
#                     point_pairs = v.split(',')
#                     for pair in point_pairs:
#                         # Split by @ to separate WKB from timestamp
#                         if '@' in pair:
#                             wkb_part = pair.split('@')[0].strip()
#                             if wkb_part:
#                                 try:
#                                     # Decode WKB hex to get coordinates
#                                     # WKB is in hex format, need to convert
#                                     wkb_bytes = bytes.fromhex(wkb_part)
#                                     point = wkb.loads(wkb_bytes)
#                                     # Extract lat/lng (Shapely uses x/y which is lng/lat)
#                                     coords.append([point.x, point.y])
#                                 except Exception as e:
#                                     print(f"Error parsing WKB point: {e}")
#                                     continue
#                     if coords:
#                         print(f"Parsed MobilityDB sequence with {len(coords)} points from WKB")
#                         return coords
#                 except Exception as e:
#                     print(f"Error parsing MobilityDB sequence: {e}")
            
#             # Try LINESTRING format (for sequences)
#             if 'LINESTRING' in v.upper():
#                 match = re.search(r'LINESTRINGM?\s*\(([^)]+)\)', v, re.IGNORECASE)
#                 if match:
#                     coords_str = match.group(1)
#                     coords = []
#                     for coord_pair in coords_str.split(','):
#                         parts = coord_pair.strip().split()
#                         if len(parts) >= 2:
#                             try:
#                                 lng = float(parts[0])
#                                 lat = float(parts[1])
#                                 coords.append([lng, lat])
#                             except ValueError:
#                                 continue
#                     if coords:
#                         print(f"Parsed LINESTRING with {len(coords)} points")
#                         return coords
            
#             # Try POINT format
#             point_match = re.search(r'POINT\s*\(([^)]+)\)', v, re.IGNORECASE)
#             if point_match:
#                 parts = point_match.group(1).strip().split()
#                 if len(parts) >= 2:
#                     try:
#                         lng = float(parts[0])
#                         lat = float(parts[1])
#                         return [[lng, lat]]
#                     except ValueError:
#                         pass
            
#             # If it's a plain string, return as-is for frontend to parse
#             return v
        
#         # If it's a database object, try to convert it
#         # TGeogPoint might have a method to get the time-series data
#         if hasattr(v, '__str__'):
#             trajectory_str = str(v)
#             # Try to parse the string representation
#             return validate_trajectory(trajectory_str)
        
#         return v
#     except Exception as e:
#         print(f"Error validating trajectory: {e}")
#         return str(v) if v else None

# Trajectory = Annotated[Any, BeforeValidator(validate_trajectory)]

class FlightCreate(BaseModel):
    callsign: str
    trajectory: str 
    ground_speed_reported: str
    vertical_speed_reported: str
    track_reported: str
    
    departure_runway_id: int
    arrival_runway_id: int


class Runway(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    length: float
    width: float
    surface: str
    is_lighted: bool
    
    le_ident: str
    le_coordinates: Optional[GeoPoint]
    le_heading: float
    le_displaced_threshold: Optional[float]

    he_ident: str
    he_coordinates: Optional[GeoPoint]
    he_heading: float
    he_displaced_threshold: Optional[float]


class AirportBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    name: str
    coordinates: Optional[GeoPoint]
    iso_country: str
    icao_code: str
    iata_code: str

class RunwayWithAirport(Runway):
    model_config = ConfigDict(from_attributes=True)
    
    airport: AirportBase

class Flight(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    callsign: str
    trajectory: str

    length: float
    duration: float
    start_time: datetime
    end_time: datetime  

    departure_runway: RunwayWithAirport
    arrival_runway: RunwayWithAirport

class FlightWithData(Flight):
    ground_speed_reported: str
    vertical_speed_reported: str
    track_reported: str
    altitude: str


class Airport(AirportBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    continent: str
    iso_region: str
    municipality: str
    wikipedia_link: Optional[str]
    keywords: Optional[str]

    # Include relationships by referencing the other Pydantic model
    runways: List[Runway] = []


class FIRBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    name: str
    icao_code: str

    lower_boundary: int
    upper_boundary: int


class FIRWithGeometry(FIRBase):
    model_config = ConfigDict(from_attributes=True)
    area: Optional[GeoJSON]


class Country(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    name: str
    iso_code_2: str
    iso_code_3: str

class CountryWithFIRS(Country):
    firs: List[FIRBase] = []


class CountryWithGeometry(Country):
    model_config = ConfigDict(from_attributes=True)
    area_simplified: Optional[GeoJSON]


class PlaneType(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    iata_code: str | None
    icao_code: str | None


class Airline(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str | None
    common_name: str | None
    callsign: str | None

    iata_code: str | None
    icao_code: str | None

    # country: Country