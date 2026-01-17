export interface Airport {
  IATAcode: string;
  ICAOcode: string;
  lat: number;
  lng: number;
  city: string;
  name?: string;
  country?: string;
}

export interface Flight {
  id: string;
  flightNumber: string;
  origin: Airport;
  destination: Airport;
  distance: number;
  duration: number;
  trajectory: string
  airline?: string;

  aircraft?: string;
  departureTime?: Date;
  arrivalTime?: Date;

  // Backend fields
  callsign?: string;
  groundSpeed?: string;
  verticalSpeed?: string;
  track?: string;
  altitude?: string;
  backendId?: number; // Store backend ID for API calls
}

export interface User {
  id: string;
  email: string;
  name: string;
}

