import type { Flight, Airport } from '../types';
import type { BackendAirport, BackendFlightBasic, BackendFlightWithData } from './api';
import { getMockAirline, getMockAircraft } from './mockData';
import wellknown from 'wellknown';

/**
 * Convert backend airport to frontend airport format
 */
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
  const origin = mapBackendAirportToFrontend(backendFlight.departure_runway.airport);
  const destination = mapBackendAirportToFrontend(backendFlight.arrival_runway.airport);
  let trajectory = parseTrajectory(backendFlight.trajectory);
  
  // Use callsign as flight number, or generate one
  const flightNumber = backendFlight.callsign || `FLIGHT-${index || 0}`;
  const startDate = new Date(backendFlight.start_time)
  const endDate = new Date(backendFlight.end_time)


  return {
    id: `flight-${backendFlight.callsign}-${index || Date.now()}`,
    flightNumber,
    origin,
    destination,
    distance: backendFlight.length,
    duration: backendFlight.duration,
    trajectory: trajectory,
    airline: getMockAirline(backendFlight.callsign), // Mock data
    aircraft: getMockAircraft(backendFlight.callsign), // Mock data
    departureTime: startDate,
    arrivalTime: endDate,
    callsign: backendFlight.callsign,
    backendId: backendFlight.id
  };
}


export function mapBackendFlightToFrontendDetailed(backendFlight: BackendFlightWithData, index?: number): Flight {
  const origin = mapBackendAirportToFrontend(backendFlight.departure_runway.airport);
  const destination = mapBackendAirportToFrontend(backendFlight.arrival_runway.airport);
  let trajectory = parseTrajectory(backendFlight.trajectory);
  
  // Use callsign as flight number, or generate one
  const flightNumber = backendFlight.callsign || `FLIGHT-${index || 0}`;
  const startDate = new Date(backendFlight.start_time)
  const endDate = new Date(backendFlight.end_time)


  return {
    id: `flight-${backendFlight.callsign}-${index || Date.now()}`,
    flightNumber,
    origin,
    destination,
    distance: backendFlight.length,
    duration: backendFlight.duration,
    altitude: backendFlight.altitude,
    trajectory: trajectory,
    airline: getMockAirline(backendFlight.callsign), // Mock data
    aircraft: getMockAircraft(backendFlight.callsign), // Mock data
    departureTime: startDate,
    arrivalTime: endDate,
    callsign: backendFlight.callsign,
    groundSpeed: backendFlight.ground_speed_reported,
    verticalSpeed: backendFlight.vertical_speed_reported,
    track: backendFlight.track_reported,
    backendId: backendFlight.id
  };
}

