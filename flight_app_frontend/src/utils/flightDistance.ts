import * as turf from '@turf/turf';
import type { Flight } from '../types';

function hasUsableCoords(flight: Flight): boolean {
  const { originAirport: o, destinationAirport: d } = flight;
  return (
    Number.isFinite(o.lat) &&
    Number.isFinite(o.lng) &&
    Number.isFinite(d.lat) &&
    Number.isFinite(d.lng) &&
    !(o.lat === 0 && o.lng === 0 && d.lat === 0 && d.lng === 0)
  );
}

/** Great-circle distance between departure and arrival airports, in kilometers. */
export function getGreatCircleDistanceKm(flight: Flight): number | null {
  if (!hasUsableCoords(flight)) return null;
  return turf.distance(
    turf.point([flight.originAirport.lng, flight.originAirport.lat]),
    turf.point([flight.destinationAirport.lng, flight.destinationAirport.lat]),
    { units: 'kilometers' }
  );
}

/**
 * Preferred flight distance in km: trajectory length when available,
 * otherwise great-circle between airports.
 */
export function getFlightDistanceKm(flight: Flight): number | null {
  if (flight.distance != null && Number.isFinite(flight.distance)) {
    return flight.distance / 1000;
  }
  return getGreatCircleDistanceKm(flight);
}
