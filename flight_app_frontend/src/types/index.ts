export interface Airport {
  id?: number;
  IATAcode: string;
  ICAOcode: string;
  lat: number;
  lng: number;
  city: string;
  name?: string;
  country?: string;
}

export interface Flight {
  id: number;
  flightNumber: string;
  originAirport: Airport;
  destinationAirport: Airport;
  origin?: Runway;
  destination?: Runway;
  distance: number | null;
  duration: number | null;
  trajectory: any;
  aircraft?: Plane;
  airline?: Airline;

  departureTime?: Date | null;
  arrivalTime?: Date | null;
  scheduledDeparture?: Date | null;
  scheduledArrival?: Date | null;
  departureDelaySeconds?: number | null;
  arrivalDelaySeconds?: number | null;

  // Backend fields
  callsign?: string;
  groundSpeed?: string | null;
  verticalSpeed?: string | null;
  track?: string | null;
  altitude?: string | null;
  countriesFlown?: RegionData[];
  firsFlown?: FirRegionData[];
  backendId?: number;
}

export interface RegionData {
  start: Date;
  end: Date;
  countryName: string;
  countryISOCode: string;
}

export interface FirRegionData {
  start: Date;
  end: Date;
  firName: string;
  firIcaoCode: string;
}

export interface Plane {
  id: number;
  registartion: string;
  registartionCountryName: string;
  registartionCountryISO2: string;
  ageDuringFlightInYears: number;
  typeName: string;
  IATATypeCode: string;
  ICAOTypeCode: string;
}

export interface Airline {
  id: number;
  name: string;
  IATACode: string;
  ICAOCode: string;
  registartionCountryName: string;
  registartionCountryISO2: string;
}

export interface Runway {
  id: number;
  airport: Airport;
  length: number;
  width: number;
  surface: string;
  leIdent: string;
  leCoordinates: { lat: number; lng: number } | null;
  leHeading: number;
  leDisplacedThreshold: number | null;
  heIdent: string;
  heCoordinates: { lat: number; lng: number } | null;
  heHeading: number;
  heDisplacedThreshold: number | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
}
