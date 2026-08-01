from typing import List, Optional
from geoalchemy2 import Geography
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy import Integer, String, ForeignKey, DateTime
from sqlalchemy.types import UserDefinedType
from datetime import date, datetime


class Base(DeclarativeBase):
    pass


class TGeogPoint(UserDefinedType):
    def get_col_spec(self, **kw):
        return "TGEOGPOINT"
 

class TFloat(UserDefinedType):
    def get_col_spec(self, **kw):
        return "TFLOAT"


class Flight(Base):
    __tablename__ = "flights"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[Optional[str]]
    callsign: Mapped[str]

    scheduled_departure: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    scheduled_arrival: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    start_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    trajectory: Mapped[Optional[TGeogPoint]] = mapped_column(TGeogPoint, nullable=True)
    ground_speed_reported: Mapped[Optional[TFloat]] = mapped_column(TFloat, nullable=True)
    vertical_speed_reported: Mapped[Optional[TFloat]] = mapped_column(TFloat, nullable=True)
    track_reported: Mapped[Optional[TFloat]] = mapped_column(TFloat, nullable=True)

    departure_airport_id: Mapped[int] = mapped_column(ForeignKey("airports.id"))
    arrival_airport_id: Mapped[int] = mapped_column(ForeignKey("airports.id"))
    departure_runway_id: Mapped[Optional[int]] = mapped_column(ForeignKey("runways.id"), nullable=True)
    arrival_runway_id: Mapped[Optional[int]] = mapped_column(ForeignKey("runways.id"), nullable=True)
    plane_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planes.id"), nullable=True)
    airline_id: Mapped[int] = mapped_column(ForeignKey("airlines.id"))

    departure_airport: Mapped["Airport"] = relationship(
        foreign_keys=[departure_airport_id], back_populates="departed_flights"
    )
    arrival_airport: Mapped["Airport"] = relationship(
        foreign_keys=[arrival_airport_id], back_populates="arrived_flights"
    )
    departure_runway: Mapped[Optional["Runway"]] = relationship(
        foreign_keys=[departure_runway_id], back_populates="departed_flights"
    )
    arrival_runway: Mapped[Optional["Runway"]] = relationship(
        foreign_keys=[arrival_runway_id], back_populates="arrived_flights"
    )
    plane: Mapped[Optional["Plane"]] = relationship(back_populates="flights")
    airline: Mapped["Airline"] = relationship(back_populates="flights")
    country_segments: Mapped[List["FlightCountrySegment"]] = relationship(
        back_populates="flight",
        cascade="all, delete-orphan",
        order_by="FlightCountrySegment.entry_time",
    )
    fir_segments: Mapped[List["FlightFirSegment"]] = relationship(
        back_populates="flight",
        cascade="all, delete-orphan",
        order_by="FlightFirSegment.entry_time",
    )

    @property
    def trajectory_serialized(self):
        """Serialize trajectory for API response"""
        if self.trajectory is None:
            return None
        return str(self.trajectory)

    @property
    def departure_delay_seconds(self) -> Optional[float]:
        if self.start_time is None or self.scheduled_departure is None:
            return None
        return (self.start_time - self.scheduled_departure).total_seconds()

    @property
    def arrival_delay_seconds(self) -> Optional[float]:
        if self.end_time is None or self.scheduled_arrival is None:
            return None
        return (self.end_time - self.scheduled_arrival).total_seconds()


class Airport(Base):
    __tablename__ = "airports"
    id: Mapped[int] = mapped_column(primary_key=True) 
    name: Mapped[str]
    coordinates: Mapped[Geography] = mapped_column(Geography("POINT", srid=4326, spatial_index=False))
    continent: Mapped[str] = mapped_column(String(10))
    iso_country: Mapped[str] = mapped_column(String(2), ForeignKey("countries.iso_code_2")) 
    iso_region: Mapped[str] = mapped_column(String(10)) 
    municipality: Mapped[str]
    icao_code: Mapped[str] = mapped_column(String(4))
    iata_code: Mapped[str] = mapped_column(String(3))
    wikipedia_link: Mapped[Optional[str]]
    keywords: Mapped[Optional[str]]

    country: Mapped["Country"] = relationship(back_populates="airports")
    runways: Mapped[List["Runway"]] = relationship(back_populates="airport")
    departed_flights: Mapped[List["Flight"]] = relationship(
        foreign_keys=[Flight.departure_airport_id], back_populates="departure_airport"
    )
    arrived_flights: Mapped[List["Flight"]] = relationship(
        foreign_keys=[Flight.arrival_airport_id], back_populates="arrival_airport"
    )


class Runway(Base):
    __tablename__ = "runways"
    id: Mapped[int] = mapped_column(primary_key=True) 
    length: Mapped[float]
    width: Mapped[float]
    surface: Mapped[str]
    is_lighted: Mapped[bool]
    
    le_ident: Mapped[str]
    le_coordinates: Mapped[Geography] = mapped_column(Geography("POINT", srid=4326, spatial_index=False))
    le_heading: Mapped[float]
    le_displaced_threshold: Mapped[Optional[float]]

    he_ident: Mapped[str]
    he_coordinates: Mapped[Geography] = mapped_column(Geography("POINT", srid=4326, spatial_index=False))
    he_heading: Mapped[float]
    he_displaced_threshold: Mapped[Optional[float]]

    airport_id: Mapped[int] = mapped_column(ForeignKey("airports.id"))

    airport: Mapped["Airport"] = relationship(back_populates="runways")
    departed_flights: Mapped[List["Flight"]] = relationship(
        foreign_keys=[Flight.departure_runway_id], back_populates="departure_runway"
    )
    arrived_flights: Mapped[List["Flight"]] = relationship(
        foreign_keys=[Flight.arrival_runway_id], back_populates="arrival_runway"
    )


class Country(Base):
    __tablename__ = "countries"
    id: Mapped[int] = mapped_column(primary_key=True) 
    name: Mapped[str]
    area: Mapped[Geography] = mapped_column(Geography("MULTIPOLYGON", srid=4326, spatial_index=False))
    area_simplified: Mapped[Optional[Geography]] = mapped_column(Geography("MULTIPOLYGON", srid=4326, spatial_index=False))
    iso_code_2: Mapped[str] = mapped_column(String(2), index=True, unique=True)
    iso_code_3: Mapped[str] = mapped_column(String(3), index=True, unique=True)

    airports: Mapped[List["Airport"]] = relationship(back_populates="country")
    airlines: Mapped[List["Airline"]] = relationship(back_populates="country")
    firs: Mapped[List["FIR"]] = relationship(back_populates='country')
    planes_registered: Mapped[List["Plane"]] = relationship(back_populates='registration_country')
    flight_segments: Mapped[List["FlightCountrySegment"]] = relationship(back_populates="country")


class FIR(Base):
    __tablename__ = 'firs'
    id: Mapped[int] = mapped_column(primary_key=True) 

    area: Mapped[Geography] = mapped_column(Geography("MULTIPOLYGON", srid=4326, spatial_index=False))
    icao_code: Mapped[str] = mapped_column(String(4))
    name: Mapped[str]
    lower_boundary: Mapped[int]
    upper_boundary: Mapped[int]
    
    country_iso_code: Mapped[str] = mapped_column(ForeignKey("countries.iso_code_2"))

    country: Mapped["Country"] = relationship(back_populates='firs')
    flight_segments: Mapped[List["FlightFirSegment"]] = relationship(back_populates="fir")


class FlightCountrySegment(Base):
    __tablename__ = "flight_country_segments"

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_id: Mapped[int] = mapped_column(ForeignKey("flights.id", ondelete="CASCADE"), index=True)
    country_id: Mapped[int] = mapped_column(ForeignKey("countries.id"), index=True)
    entry_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    exit_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    flight: Mapped["Flight"] = relationship(back_populates="country_segments")
    country: Mapped["Country"] = relationship(back_populates="flight_segments")

    @property
    def duration_seconds(self) -> float:
        return (self.exit_time - self.entry_time).total_seconds()


class FlightFirSegment(Base):
    __tablename__ = "flight_fir_segments"

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_id: Mapped[int] = mapped_column(ForeignKey("flights.id", ondelete="CASCADE"), index=True)
    fir_id: Mapped[int] = mapped_column(ForeignKey("firs.id"), index=True)
    entry_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    exit_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    flight: Mapped["Flight"] = relationship(back_populates="fir_segments")
    fir: Mapped["FIR"] = relationship(back_populates="flight_segments")

    @property
    def duration_seconds(self) -> float:
        return (self.exit_time - self.entry_time).total_seconds()


class AircraftManufacturer(Base):
    __tablename__ = "aircraft_manufacturers"
    id: Mapped[int] = mapped_column(primary_key=True)

    name: Mapped[str] = mapped_column(unique=True)

    plane_types: Mapped[List["PlaneTypes"]] = relationship(back_populates="manufacturer")


class PlaneTypes(Base):
    __tablename__ = "plane_types"
    id: Mapped[int] = mapped_column(primary_key=True)

    name: Mapped[str]
    iata_code: Mapped[Optional[str]]
    icao_code: Mapped[Optional[str]]
    type: Mapped[Optional[str]]
    family: Mapped[Optional[str]]

    manufacturer_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("aircraft_manufacturers.id"), nullable=True
    )

    manufacturer: Mapped[Optional["AircraftManufacturer"]] = relationship(back_populates="plane_types")
    planes: Mapped[List["Plane"]] = relationship(back_populates='plane_type')


class Plane(Base):
    __tablename__ = "planes"
    id: Mapped[int] = mapped_column(primary_key=True)

    registration: Mapped[str] = mapped_column(unique=True)
    introduction_date: Mapped[Optional[date]]

    plane_type_id: Mapped[int] = mapped_column(ForeignKey("plane_types.id"))
    registration_country_iso_code: Mapped[Optional[str]] = mapped_column(
        ForeignKey("countries.iso_code_2"), nullable=True
    )

    plane_type: Mapped["PlaneTypes"] = relationship(back_populates='planes')
    registration_country: Mapped[Optional["Country"]] = relationship(back_populates='planes_registered')
    flights: Mapped[List["Flight"]] = relationship(back_populates='plane')


class Airline(Base):
    __tablename__ = "airlines"
    id: Mapped[int] = mapped_column(primary_key=True)


    full_name: Mapped[str]
    common_name: Mapped[str]
    callsign: Mapped[Optional[str]] 
    iata_code: Mapped[Optional[str]]
    icao_code: Mapped[Optional[str]]

    country_iso_code: Mapped[str] = mapped_column(ForeignKey("countries.iso_code_2"))
    country: Mapped["Country"] = relationship(back_populates='airlines')
    flights: Mapped[List["Flight"]] = relationship(back_populates='airline') 
