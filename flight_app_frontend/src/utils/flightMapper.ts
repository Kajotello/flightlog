import type { Flight, Airport, Runway, Airline, Plane } from '../types';
import type { BackendAirline, BackendAirport, BackendFlightBasic, BackendFlightWithData, BackendPlane, BackendRunwayWithAirport } from './api';
import wellknown from 'wellknown';

/**
 * Convert backend airport to frontend airport format
 */

function getDecimalYears(date1: Date, date2: Date) {
  const diffInMs = Math.abs(date2.getTime() - date1.getTime());
  const msInYear = 1000 * 60 * 60 * 24 * 365.25; 
  
  return diffInMs / msInYear;
}


export function mapBackendAirportToFrontend(backendAirport: BackendAirport): Airport {
  const coords = backendAirport.coordinates;
  return {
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
  const airport = mapBackendAirportToFrontend(backendRunway.airport)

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
  }
}

export function mapBackendAirlineToFrontend(backendAirline: BackendAirline): Airline {
  return {
    id: backendAirline.id,
    name: backendAirline.full_name,
    IATACode: backendAirline.iata_code,
    ICAOCode: backendAirline.icao_code,
    registartionCountryName: backendAirline.country.name,
    registartionCountryISO2: backendAirline.country.iso_code_2
  }
}

export function mapBackendPlaneToFrontend(backendPlane: BackendPlane, flightDate: Date): Plane {
  const ageOfPlane = Number(getDecimalYears(new Date(backendPlane.introduction_date), flightDate).toFixed(2))

  return {
    id: backendPlane.id,
    registartion: backendPlane.registration,
    typeName: backendPlane.plane_type.name,
    IATATypeCode: backendPlane.plane_type.iata_code,
    ICAOTypeCode: backendPlane.plane_type.icao_code,
    registartionCountryName: backendPlane.registration_country.name,
    registartionCountryISO2: backendPlane.registration_country.iso_code_2,
    ageDuringFlightInYears: ageOfPlane 
  }
}


/**
 * Parse trajectory from backend - handles various formats including time-series data
 * Returns array of [lat, lng] coordinates
 */
function parseTrajectory(trajectory: any): [number, number][] {
  try {
    
    // If trajectory is null or undefined
    if (trajectory === null || trajectory === undefined) {
      console.warn('Trajectory is null or undefined');
      return [];
    }
    const geojsonData = wellknown.parse(trajectory);
    return geojsonData

  } catch (error) {
    console.error('Failed to parse trajectory:', trajectory, error);
    return [];
  }
}


/**
 * Convert backend flight to frontend flight format
 */
export function mapBackendFlightToFrontendBasic(backendFlight: BackendFlightBasic, index?: number): Flight {
  const flightNumber = backendFlight.number || `FLIGHT-${index || 0}`;
  const startDate = new Date(backendFlight.start_time)
  const endDate = new Date(backendFlight.end_time)

  const originRunway = mapBackendRunwayToFrontend(backendFlight.departure_runway);
  const destinationRunway = mapBackendRunwayToFrontend(backendFlight.arrival_runway);
  const airline = mapBackendAirlineToFrontend(backendFlight.airline)
  const aircraft = mapBackendPlaneToFrontend(backendFlight.plane, startDate)
  let trajectory = parseTrajectory(backendFlight.trajectory);

  return {
    id: backendFlight.id,
    flightNumber,
    origin: originRunway,
    destination: destinationRunway,
    distance: backendFlight.length,
    duration: backendFlight.duration,
    trajectory: trajectory,
    airline: airline,
    aircraft: aircraft,
    departureTime: startDate,
    arrivalTime: endDate,
    callsign: backendFlight.callsign,
  };
}


export function mapBackendFlightToFrontendDetailed(backendFlight: BackendFlightWithData, index?: number): Flight {
  const flightNumber = backendFlight.number || `FLIGHT-${index || 0}`;
  const startDate = new Date(backendFlight.start_time)
  const endDate = new Date(backendFlight.end_time)

  const originRunway = mapBackendRunwayToFrontend(backendFlight.departure_runway);
  const destinationRunway = mapBackendRunwayToFrontend(backendFlight.arrival_runway);
  const airline = mapBackendAirlineToFrontend(backendFlight.airline)
  const aircraft = mapBackendPlaneToFrontend(backendFlight.plane, startDate)
  let trajectory = parseTrajectory(backendFlight.trajectory);


  return {
    id: backendFlight.id,
    flightNumber,
    origin: originRunway,
    destination: destinationRunway,
    distance: backendFlight.length,
    duration: backendFlight.duration,
    altitude: backendFlight.altitude,
    trajectory: trajectory,
    airline: airline,
    aircraft: aircraft,
    departureTime: startDate,
    arrivalTime: endDate,
    callsign: backendFlight.callsign,
    groundSpeed: backendFlight.ground_speed_reported,
    verticalSpeed: backendFlight.vertical_speed_reported,
    track: backendFlight.track_reported,
    backendId: backendFlight.id,
    countriesFlown: backendFlight.countries_flown.map((country) => {return {start: new Date(country.start), end: new Date(country.end), countryISOCode: country.country.iso_code_2, countryName: country.country.name}})
  };
}

