from typing import List, Optional, Annotated, Any, Literal
from pydantic import BaseModel, ConfigDict, BeforeValidator, field_validator
from datetime import datetime, timedelta
from geoalchemy2.shape import to_shape
import shapely
from datetime import date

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


class FlightCreate(BaseModel):
    callsign: str
    departure_airport_id: int
    arrival_airport_id: int
    airline_id: int

    number: str | None = None
    departure_runway_id: int | None = None
    arrival_runway_id: int | None = None
    plane_id: int | None = None

    trajectory: str | None = None
    ground_speed_reported: str | None = None
    vertical_speed_reported: str | None = None
    track_reported: str | None = None

    start_time: datetime | None = None
    end_time: datetime | None = None
    scheduled_departure: datetime | None = None
    scheduled_arrival: datetime | None = None


class FlightTrajectoryUpdate(BaseModel):
    trajectory: str
    ground_speed_reported: str | None = None
    vertical_speed_reported: str | None = None
    track_reported: str | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None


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


class CountryGeneralStats(BaseModel):
    departures: int
    arrivals: int
    overflights: int


class CountryAirportStatItem(BaseModel):
    id: int
    name: str
    iata_code: str
    icao_code: str
    coordinates: Optional[GeoPoint]
    departed_flights_count: int
    arrived_flights_count: int


class CountryAirportStats(BaseModel):
    visited: List[CountryAirportStatItem]
    unvisited: List[CountryAirportStatItem]


class CountryFirStatItem(BaseModel):
    id: int
    name: str
    icao_code: str
    lower_boundary: int
    upper_boundary: int
    flights_count: int


class CountryFirStats(BaseModel):
    visited: List[CountryFirStatItem]
    unvisited: List[CountryFirStatItem]


class CountryHoursStats(BaseModel):
    hours_flown: float


class FlightActivitySummary(BaseModel):
    flights_count: int
    total_distance_m: float
    total_duration_seconds: float


class SubtypeStatsItem(BaseModel):
    id: int | None = None
    key: str
    name: str
    flights_count: int
    total_distance_m: float
    total_duration_seconds: float


class SubtypeStatsList(BaseModel):
    items: List[SubtypeStatsItem]


class TopNItem(BaseModel):
    id: int | None = None
    key: str
    name: str
    value: float
    iso_code_2: str | None = None
    iso_code_3: str | None = None


class TopNList(BaseModel):
    metric: str
    n: int
    items: List[TopNItem]


class NamedGroup(BaseModel):
    name: str


class AircraftManufacturer(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class PlaneType(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    iata_code: str | None
    icao_code: str | None
    type: str | None = None
    family: str | None = None
    manufacturer: AircraftManufacturer | None = None


class Airline(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str | None
    common_name: str | None
    callsign: str | None

    iata_code: str | None
    icao_code: str | None

    country: Country


class PlaneTypeWithCount(PlaneType):
    flight_count: int


class AirlineWithCount(Airline):
    flight_count: int


class CountryWithCount(Country):
    flight_count: int


class CountryMostCommonStats(BaseModel):
    aircraft: PlaneTypeWithCount | None = None
    airline: AirlineWithCount | None = None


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
    id: int | None = None
    name: str
    coordinates: Optional[GeoPoint]
    iso_country: str
    icao_code: str
    iata_code: str
    municipality: str | None = None


class AirportGeneralStats(BaseModel):
    departures: int
    arrivals: int
    destination_airports: int
    destination_countries: int
    departing_airlines: int
    aircraft: int
    aircraft_types: int


class AirportRunwayStatItem(Runway):
    takeoff_count: int
    landing_count: int
    usage: Literal["takeoff", "landing", "both", "unused"]


class AirportRunwayStats(BaseModel):
    runways: List[AirportRunwayStatItem]


class AirportDestinationItem(BaseModel):
    airport: AirportBase
    azimuth_deg: float
    distance_m: float


class AirportDestinationStats(BaseModel):
    destinations: List[AirportDestinationItem]


class AirportMostCommonStats(BaseModel):
    airlines: List[AirlineWithCount]
    countries: List[CountryWithCount]
    aircraft_types: List[PlaneTypeWithCount]


class AirportFlightMonthBucket(BaseModel):
    month: int
    count: int


class AirportFlightMonthStats(BaseModel):
    buckets: List[AirportFlightMonthBucket]


class AirportFlightHourBucket(BaseModel):
    hour: int
    count: int


class AirportFlightHourStats(BaseModel):
    buckets: List[AirportFlightHourBucket]


class AirportFlightDayHourBucket(BaseModel):
    day_of_year: int
    hour: int
    count: int


class AirportFlightDayHourStats(BaseModel):
    buckets: List[AirportFlightDayHourBucket]


class RunwayWithAirport(Runway):
    model_config = ConfigDict(from_attributes=True)
    
    airport: AirportBase


class Plane(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    registration: str
    introduction_date: date | None
    plane_type: PlaneType
    registration_country: Country | None = None


class CountryFlightTrajectory(BaseModel):
    flight_id: int
    callsign: str
    number: str | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    departure_airport: AirportBase
    arrival_airport: AirportBase
    airline: Airline
    plane: Plane | None = None
    trajectory: str


class CountryTrajectoriesStats(BaseModel):
    flights: List[CountryFlightTrajectory]


class Flight(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    callsign: str
    number: str | None = None
    trajectory: str | None = None

    length: float | None = None
    duration: float | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    scheduled_departure: datetime | None = None
    scheduled_arrival: datetime | None = None
    departure_delay_seconds: float | None = None
    arrival_delay_seconds: float | None = None

    departure_airport: AirportBase
    arrival_airport: AirportBase
    departure_runway: RunwayWithAirport | None = None
    arrival_runway: RunwayWithAirport | None = None
    plane: Plane | None = None
    airline: Airline


class FlightSearchPage(BaseModel):
    items: List[Flight]
    total: int
    page: int
    page_size: int


class RegionData(BaseModel):
    start: datetime
    end: datetime
    duration_seconds: float
    country: Country


class FirRegionData(BaseModel):
    start: datetime
    end: datetime
    duration_seconds: float
    fir: FIRBase


class FlightWithData(Flight):
    ground_speed_reported: str | None = None
    vertical_speed_reported: str | None = None
    track_reported: str | None = None
    altitude: str | None = None
    countries_flown: List[RegionData] = []
    firs_flown: List[FirRegionData] = []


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


