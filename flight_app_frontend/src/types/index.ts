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
  id: number;
  flightNumber: string;
  origin: Runway;
  destination: Runway;
  distance: number;
  duration: number;
  trajectory: string
  aircraft: Plane;
  airline: Airline;

  departureTime?: Date;
  arrivalTime?: Date;

  // Backend fields
  callsign?: string;
  groundSpeed?: string;
  verticalSpeed?: string;
  track?: string;
  altitude?: string;
  countriesFlown: [RegionData]
}

export interface RegionData {
  start: Date;
  end: Date;
  countryName: string;
  countryISOCode: string;
}

export interface Plane {
  id:  number;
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

