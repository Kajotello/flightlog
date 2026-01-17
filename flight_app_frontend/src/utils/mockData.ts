import type { Flight, Airport } from '../types';

// Major airports with coordinates
const airports: Airport[] = [
  { code: 'JFK', lat: 40.6413, lng: -73.7781, city: 'New York', name: 'John F. Kennedy International', country: 'USA' },
  { code: 'LAX', lat: 33.9425, lng: -118.4081, city: 'Los Angeles', name: 'Los Angeles International', country: 'USA' },
  { code: 'LHR', lat: 51.4700, lng: -0.4543, city: 'London', name: 'Heathrow', country: 'UK' },
  { code: 'CDG', lat: 49.0097, lng: 2.5479, city: 'Paris', name: 'Charles de Gaulle', country: 'France' },
  { code: 'FRA', lat: 50.0379, lng: 8.5622, city: 'Frankfurt', name: 'Frankfurt am Main', country: 'Germany' },
  { code: 'DXB', lat: 25.2532, lng: 55.3657, city: 'Dubai', name: 'Dubai International', country: 'UAE' },
  { code: 'SIN', lat: 1.3644, lng: 103.9915, city: 'Singapore', name: 'Changi', country: 'Singapore' },
  { code: 'NRT', lat: 35.7647, lng: 140.3863, city: 'Tokyo', name: 'Narita', country: 'Japan' },
  { code: 'SYD', lat: -33.9399, lng: 151.1753, city: 'Sydney', name: 'Kingsford Smith', country: 'Australia' },
  { code: 'AMS', lat: 52.3105, lng: 4.7683, city: 'Amsterdam', name: 'Schiphol', country: 'Netherlands' },
  { code: 'MAD', lat: 40.4839, lng: -3.5680, city: 'Madrid', name: 'Adolfo Suárez Madrid–Barajas', country: 'Spain' },
  { code: 'FCO', lat: 41.8003, lng: 12.2389, city: 'Rome', name: 'Leonardo da Vinci–Fiumicino', country: 'Italy' },
  { code: 'IST', lat: 41.2753, lng: 28.7519, city: 'Istanbul', name: 'Istanbul Airport', country: 'Turkey' },
  { code: 'HKG', lat: 22.3080, lng: 113.9185, city: 'Hong Kong', name: 'Hong Kong International', country: 'Hong Kong' },
  { code: 'ICN', lat: 37.4602, lng: 126.4407, city: 'Seoul', name: 'Incheon', country: 'South Korea' },
];

// Generate a trajectory between two airports
function generateTrajectory(origin: Airport, destination: Airport, numPoints: number = 50): [number, number][] {
  const trajectory: [number, number][] = [];
  
  for (let i = 0; i <= numPoints; i++) {
    const t = i / numPoints;
    // Use great circle interpolation with some variation
    const lat = origin.lat + (destination.lat - origin.lat) * t + Math.sin(t * Math.PI) * 0.5;
    const lng = origin.lng + (destination.lng - origin.lng) * t + Math.sin(t * Math.PI) * 0.3;
    trajectory.push([lat, lng]);
  }
  
  return trajectory;
}

// Generate telemetry data
function generateTelemetry(duration: number, maxAltitude: number, maxSpeed: number) {
  const telemetry = [];
  const steps = 20;
  
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const time = new Date(Date.now() - (duration * (1 - t))).toISOString();
    
    // Simulate flight phases
    let altitude: number;
    let speed: number;
    
    if (t < 0.1) {
      // Takeoff
      altitude = maxAltitude * (t / 0.1);
      speed = maxSpeed * 0.3 + (maxSpeed * 0.4 * (t / 0.1));
    } else if (t < 0.9) {
      // Cruise
      altitude = maxAltitude * (0.95 + Math.sin(t * Math.PI * 4) * 0.05);
      speed = maxSpeed * (0.85 + Math.sin(t * Math.PI * 2) * 0.15);
    } else {
      // Landing
      altitude = maxAltitude * ((1 - t) / 0.1);
      speed = maxSpeed * (0.5 - (1 - t) / 0.1 * 0.3);
    }
    
    telemetry.push({
      time,
      altitude: Math.round(altitude),
      speed: Math.round(speed),
    });
  }
  
  return telemetry;
}

// Calculate distance between two points (Haversine formula)
function calculateDistance(origin: Airport, destination: Airport): number {
  const R = 6371; // Earth's radius in km
  const dLat = (destination.lat - origin.lat) * Math.PI / 180;
  const dLng = (destination.lng - origin.lng) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(origin.lat * Math.PI / 180) * Math.cos(destination.lat * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

const airlines = ['LH', 'UA', 'BA', 'AF', 'EK', 'SQ', 'DL', 'AA'];
const aircraftTypes = ['Boeing 737', 'Boeing 777', 'Airbus A320', 'Airbus A350', 'Boeing 787'];

/**
 * Get a consistent mock airline based on callsign
 * This ensures the same callsign always gets the same airline
 */
export function getMockAirline(callsign: string): string {
  if (!callsign) return airlines[0];
  // Use callsign hash to get consistent airline
  let hash = 0;
  for (let i = 0; i < callsign.length; i++) {
    hash = ((hash << 5) - hash) + callsign.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  return airlines[Math.abs(hash) % airlines.length];
}

/**
 * Get a consistent mock aircraft type based on callsign
 * This ensures the same callsign always gets the same aircraft
 */
export function getMockAircraft(callsign: string): string {
  if (!callsign) return aircraftTypes[0];
  // Use callsign hash to get consistent aircraft
  let hash = 0;
  for (let i = 0; i < callsign.length; i++) {
    hash = ((hash << 5) - hash) + callsign.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  return aircraftTypes[Math.abs(hash) % aircraftTypes.length];
}

export function generateMockFlights(count: number = 15): Flight[] {
  const flights: Flight[] = [];
  const now = Date.now();
  
  for (let i = 0; i < count; i++) {
    const origin = airports[Math.floor(Math.random() * airports.length)];
    let destination = airports[Math.floor(Math.random() * airports.length)];
    
    // Ensure origin and destination are different
    while (destination.code === origin.code) {
      destination = airports[Math.floor(Math.random() * airports.length)];
    }
    
    const distance = calculateDistance(origin, destination);
    const trajectory = generateTrajectory(origin, destination);
    const maxAltitude = 30000 + Math.random() * 10000; // 30k-40k feet
    const maxSpeed = 450 + Math.random() * 100; // 450-550 knots
    const duration = distance * 0.1; // Rough estimate in minutes
    const telemetry = generateTelemetry(duration, maxAltitude, maxSpeed);
    
    // Generate date (spread over last 6 months)
    const daysAgo = Math.floor(Math.random() * 180);
    const date = new Date(now - daysAgo * 24 * 60 * 60 * 1000);
    
    const flightNumber = `${airlines[Math.floor(Math.random() * airlines.length)]}${Math.floor(100 + Math.random() * 900)}`;
    
    const departureTime = new Date(date);
    departureTime.setHours(8 + Math.floor(Math.random() * 12), Math.floor(Math.random() * 60));
    const arrivalTime = new Date(departureTime);
    arrivalTime.setMinutes(arrivalTime.getMinutes() + duration);
    
    flights.push({
      id: `flight-${i + 1}`,
      flightNumber,
      origin,
      destination,
      date: date.toISOString().split('T')[0],
      distance,
      trajectory,
      telemetry,
      airline: airlines[Math.floor(Math.random() * airlines.length)],
      aircraft: aircraftTypes[Math.floor(Math.random() * aircraftTypes.length)],
      departureTime: departureTime.toISOString(),
      arrivalTime: arrivalTime.toISOString(),
      gateOut: `${Math.floor(Math.random() * 50) + 1}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`,
      gateIn: `${Math.floor(Math.random() * 50) + 1}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`,
    });
  }
  
  return flights.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export { airports };

