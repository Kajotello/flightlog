import type { Flight, Airport, Runway, Airline, Plane } from '../types';
import type { BackendAirline, BackendAirport, BackendFlightBasic, BackendFlightWithData, BackendPlane, BackendRunwayWithAirport } from './api';
import wellknown from 'wellknown';

function getDecimalYears(date1: Date, date2: Date) {
  const diffInMs = Math.abs(date2.getTime() - date1.getTime());
  const msInYear = 1000 * 60 * 60 * 24 * 365.25;
  return diffInMs / msInYear;
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function mapBackendAirportToFrontend(backendAirport: BackendAirport): Airport {
  const coords = backendAirport.coordinates;
  return {
    id: backendAirport.id,
    IATAcode: backendAirport.iata_code,
    ICAOcode: backendAirport.icao_code,
    lat: coords?.lat || 0,
    lng: coords?.lng || 0,
    city: backendAirport.municipality || backendAirport.name,
    name: backendAirport.name,
    country: backendAirport.iso_country,
  };
}

export function mapBackendRunwayToFrontend(backendRunway: BackendRunwayWithAirport): Runway {
  const airport = mapBackendAirportToFrontend(backendRunway.airport);

  return {
    id: backendRunway.id,
    airport: airport,
    length: backendRunway.length,
    width: backendRunway.width,
    surface: backendRunway.surface,
    leIdent: backendRunway.le_ident,
    leCoordinates: backendRunway.le_coordinates,
    leHeading: backendRunway.le_heading,
    leDisplacedThreshold: backendRunway.le_displaced_threshold,
    heIdent: backendRunway.he_ident,
    heCoordinates: backendRunway.he_coordinates,
    heHeading: backendRunway.he_heading,
    heDisplacedThreshold: backendRunway.he_displaced_threshold,
  };
}

export function mapBackendAirlineToFrontend(backendAirline: BackendAirline): Airline {
  return {
    id: backendAirline.id,
    name: backendAirline.full_name,
    IATACode: backendAirline.iata_code,
    ICAOCode: backendAirline.icao_code,
    registartionCountryName: backendAirline.country.name,
    registartionCountryISO2: backendAirline.country.iso_code_2,
  };
}

export function mapBackendPlaneToFrontend(backendPlane: BackendPlane, flightDate: Date | null): Plane {
  const introDate = backendPlane.introduction_date
    ? new Date(backendPlane.introduction_date)
    : null;
  const ageOfPlane =
    introDate && flightDate
      ? Number(getDecimalYears(introDate, flightDate).toFixed(2))
      : 0;

  return {
    id: backendPlane.id,
    registartion: backendPlane.registration,
    typeName: backendPlane.plane_type.name,
    IATATypeCode: backendPlane.plane_type.iata_code,
    ICAOTypeCode: backendPlane.plane_type.icao_code,
    registartionCountryName: backendPlane.registration_country?.name || '',
    registartionCountryISO2: backendPlane.registration_country?.iso_code_2 || '',
    ageDuringFlightInYears: ageOfPlane,
  };
}

function parseTrajectory(trajectory: any): [number, number][] {
  try {
    if (trajectory === null || trajectory === undefined) {
      return [];
    }
    const geojsonData = wellknown.parse(trajectory);
    return geojsonData as [number, number][];
  } catch (error) {
    console.error('Failed to parse trajectory:', trajectory, error);
    return [];
  }
}

export function mapBackendFlightToFrontendBasic(backendFlight: BackendFlightBasic, index?: number): Flight {
  const flightNumber = backendFlight.number || `FLIGHT-${index || 0}`;
  const startDate = parseOptionalDate(backendFlight.start_time);
  const endDate = parseOptionalDate(backendFlight.end_time);

  return {
    id: backendFlight.id,
    flightNumber,
    originAirport: mapBackendAirportToFrontend(backendFlight.departure_airport),
    destinationAirport: mapBackendAirportToFrontend(backendFlight.arrival_airport),
    origin: backendFlight.departure_runway
      ? mapBackendRunwayToFrontend(backendFlight.departure_runway)
      : undefined,
    destination: backendFlight.arrival_runway
      ? mapBackendRunwayToFrontend(backendFlight.arrival_runway)
      : undefined,
    distance: backendFlight.length,
    duration: backendFlight.duration,
    trajectory: parseTrajectory(backendFlight.trajectory),
    airline: backendFlight.airline
      ? mapBackendAirlineToFrontend(backendFlight.airline)
      : undefined,
    aircraft: backendFlight.plane
      ? mapBackendPlaneToFrontend(backendFlight.plane, startDate)
      : undefined,
    departureTime: startDate,
    arrivalTime: endDate,
    scheduledDeparture: parseOptionalDate(backendFlight.scheduled_departure),
    scheduledArrival: parseOptionalDate(backendFlight.scheduled_arrival),
    departureDelaySeconds: backendFlight.departure_delay_seconds,
    arrivalDelaySeconds: backendFlight.arrival_delay_seconds,
    callsign: backendFlight.callsign,
    countriesFlown: [],
  };
}

export function mapBackendFlightToFrontendDetailed(backendFlight: BackendFlightWithData, index?: number): Flight {
  const basic = mapBackendFlightToFrontendBasic(backendFlight, index);
  return {
    ...basic,
    altitude: backendFlight.altitude,
    groundSpeed: backendFlight.ground_speed_reported,
    verticalSpeed: backendFlight.vertical_speed_reported,
    track: backendFlight.track_reported,
    backendId: backendFlight.id,
    countriesFlown: (backendFlight.countries_flown || []).map((country) => ({
      start: new Date(country.start),
      end: new Date(country.end),
      countryISOCode: country.country.iso_code_2,
      countryName: country.country.name,
    })),
    firsFlown: (backendFlight.firs_flown || []).map((segment) => ({
      start: new Date(segment.start),
      end: new Date(segment.end),
      firName: segment.fir.name,
      firIcaoCode: segment.fir.icao_code,
    })),
  };
}
