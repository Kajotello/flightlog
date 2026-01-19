// API service for backend communication
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// Backend types matching the API schema
export interface TrajectoryPoint {
  lng: number;
  lat: number;
  time?: string;
}

export interface BackendFlightBasic {
  id: number;
  callsign: string;
  number: string;
  trajectory: string;
  
  length: number;
  duration: number;
  start_time: Date;
  end_time: Date;

  departure_runway: BackendRunwayWithAirport;
  arrival_runway: BackendRunwayWithAirport;

  plane: BackendPlane;
  airline: BackendAirline;
}

export interface BackendFlightWithData extends BackendFlightBasic {
  ground_speed_reported: string;
  vertical_speed_reported: string;
  track_reported: string;
  countries_flown: [{start: string, end: string, country: BackendCountry}]
  altitude: string;
}

export interface BackendAirline {
  id: number;
  full_name: string;
  common_name: string;
  callsign: string;
  iata_code: string;
  icao_code: string;
  country: BackendCountry
}

export interface BackendPlaneType {
  id: number;
  name: string;
  iata_code: string;
  icao_code: string;
}

export interface BackendPlane {
  id: number;
  registration: string;
  introduction_date: Date;
  plane_type: BackendPlaneType;
  registration_country: BackendCountry;
}

export interface BackendCountry {
  id: number;
  name: string;
  iso_code_2: string;
  iso_code_3: string;
}


export interface BackendRunwayWithAirport {
  id: number;
  length: number;
  width: number;
  surface: string;
  is_lighted: boolean;
  le_ident: string;
  le_coordinates: { lat: number; lng: number } | null;
  le_heading: number;
  le_displaced_threshold: number | null;
  he_ident: string;
  he_coordinates: { lat: number; lng: number } | null;
  he_heading: number;
  he_displaced_threshold: number | null;
  airport: BackendAirport;
}

export interface BackendRunway {
  id: number;
  length: number;
  width: number;
  surface: string;
  is_lighted: boolean;
  le_ident: string;
  le_coordinates: { lat: number; lng: number } | null;
  le_heading: number;
  le_displaced_threshold: number | null;
  he_ident: string;
  he_coordinates: { lat: number; lng: number } | null;
  he_heading: number;
  he_displaced_threshold: number | null;
}

export interface BackendAirport {
  id: number;
  name: string;
  coordinates: { lat: number; lng: number } | null;
  iso_country: string;
  icao_code: string;
  iata_code: string;
  continent: string;
  iso_region: string;
  municipality: string;
  wikipedia_link: string | null;
  keywords: string | null;
  runways?: BackendRunway[];
}

export interface FlightCreateRequest {
  callsign: string;
  trajectory: string;
  ground_speed_reported: string;
  vertical_speed_reported: string;
  track_reported: string;
  departure_runway_id: number;
  arrival_runway_id: number;
}

// API functions
export async function fetchFlights(): Promise<BackendFlightBasic[]> {
  const response = await fetch(`${API_BASE_URL}/flights`);
  if (!response.ok) {
    throw new Error(`Failed to fetch flights: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchFlightById(id: number): Promise<BackendFlightWithData> {
  const response = await fetch(`${API_BASE_URL}/flights/id/${id}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch flight: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchFlightsByCallsign(callsign: string): Promise<BackendFlightBasic[]> {
  const response = await fetch(`${API_BASE_URL}/flights/callsign/${encodeURIComponent(callsign)}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch flights: ${response.statusText}`);
  }
  return response.json();
}

export async function createFlight(flightData: FlightCreateRequest): Promise<{ response: string }> {
  const response = await fetch(`${API_BASE_URL}/flights/add`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(flightData),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(error.detail || `Failed to create flight: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchAirportById(id: number): Promise<BackendAirport> {
  const response = await fetch(`${API_BASE_URL}/airports/id/${id}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch airport: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchAirportByIata(iataCode: string): Promise<BackendAirport> {
  const response = await fetch(`${API_BASE_URL}/airports/iata/${iataCode}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch airport: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchAirportByIcao(icaoCode: string): Promise<BackendAirport> {
  const response = await fetch(`${API_BASE_URL}/airports/icao/${icaoCode}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch airport: ${response.statusText}`);
  }
  return response.json();
}

export async function searchAirports(searchTerm: string): Promise<BackendAirport[]> {
  const response = await fetch(`${API_BASE_URL}/airports/serach/${encodeURIComponent(searchTerm)}`);
  if (!response.ok) {
    throw new Error(`Failed to search airports: ${response.statusText}`);
  }
  return response.json();
}

