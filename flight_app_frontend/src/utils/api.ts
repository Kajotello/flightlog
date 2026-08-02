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
  number: string | null;
  trajectory: string | null;
  
  length: number | null;
  duration: number | null;
  start_time: string | null;
  end_time: string | null;
  scheduled_departure: string | null;
  scheduled_arrival: string | null;
  departure_delay_seconds: number | null;
  arrival_delay_seconds: number | null;

  departure_airport: BackendAirport;
  arrival_airport: BackendAirport;
  departure_runway: BackendRunwayWithAirport | null;
  arrival_runway: BackendRunwayWithAirport | null;

  plane: BackendPlane | null;
  airline: BackendAirline | null;
}

export interface BackendFlightWithData extends BackendFlightBasic {
  ground_speed_reported: string | null;
  vertical_speed_reported: string | null;
  track_reported: string | null;
  countries_flown: {start: string, end: string, country: BackendCountry}[];
  firs_flown: {start: string, end: string, fir: BackendFir}[];
  altitude: string | null;
}

export interface BackendFir {
  id: number;
  name: string;
  icao_code: string;
  lower_boundary: number;
  upper_boundary: number;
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
  introduction_date: string | null;
  plane_type: BackendPlaneType;
  registration_country: BackendCountry | null;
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
  departure_airport_id: number;
  arrival_airport_id: number;
  airline_id: number;
  number?: string | null;
  departure_runway_id?: number | null;
  arrival_runway_id?: number | null;
  plane_id?: number | null;
  trajectory?: string | null;
  ground_speed_reported?: string | null;
  vertical_speed_reported?: string | null;
  track_reported?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  scheduled_departure?: string | null;
  scheduled_arrival?: string | null;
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

export async function searchAirlines(searchTerm: string): Promise<BackendAirline[]> {
  const response = await fetch(`${API_BASE_URL}/airlines/search/${encodeURIComponent(searchTerm)}`);
  if (!response.ok) {
    throw new Error(`Failed to search airlines: ${response.statusText}`);
  }
  return response.json();
}

export async function fetchPlaneByRegistration(registration: string): Promise<BackendPlane> {
  const response = await fetch(
    `${API_BASE_URL}/aircrafts/registration/${encodeURIComponent(registration.trim())}`
  );
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(error.detail || `Failed to fetch aircraft: ${response.statusText}`);
  }
  return response.json();
}

