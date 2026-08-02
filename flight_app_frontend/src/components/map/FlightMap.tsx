import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap, GeoJSON } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import * as turf from '@turf/turf';
import type { Feature, LineString, Geometry, GeoJsonObject } from 'geojson';
import type { Flight, Airport } from '../../types';

// Fix for default marker icons in React-Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface FlightMapProps {
  flights?: Flight[];
  selectedFlight?: Flight | null;
  selectedAirport?: Airport | null;
  height?: string;
  showAllFlights?: boolean;
}

function MapController({
  center,
  zoom,
}: {
  center: [number, number];
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.flyTo(center, zoom, {
      duration: 1.5,
    });
  }, [map, center, zoom]);

  return null;
}

function hasUsableCoords(airport: Airport): boolean {
  return Number.isFinite(airport.lat) && Number.isFinite(airport.lng) && !(airport.lat === 0 && airport.lng === 0);
}

function isEmptyTrajectory(trajectory: unknown): boolean {
  if (trajectory == null) return true;
  if (Array.isArray(trajectory)) return trajectory.length === 0;
  if (typeof trajectory === 'object' && trajectory !== null && 'coordinates' in trajectory) {
    const coords = (trajectory as { coordinates: unknown }).coordinates;
    return !Array.isArray(coords) || coords.length === 0;
  }
  return false;
}

/** Convert stored trajectory (GeoJSON geometry/feature or [lat,lng][]) into GeoJSON for Leaflet. */
function trajectoryToGeoJson(trajectory: unknown): GeoJsonObject | null {
  if (isEmptyTrajectory(trajectory)) return null;

  // GeoJSON Feature
  if (
    typeof trajectory === 'object' &&
    trajectory !== null &&
    'type' in trajectory &&
    (trajectory as { type: string }).type === 'Feature'
  ) {
    return trajectory as GeoJsonObject;
  }

  // GeoJSON Geometry
  if (
    typeof trajectory === 'object' &&
    trajectory !== null &&
    'type' in trajectory &&
    'coordinates' in trajectory
  ) {
    return trajectory as Geometry;
  }

  // Array of [lat, lng] preview points
  if (Array.isArray(trajectory) && Array.isArray(trajectory[0])) {
    const first = trajectory[0] as number[];
    // Heuristic: values in typical lat range → [lat, lng]; else assume [lng, lat]
    const asLngLat =
      Math.abs(first[0]) <= 90 && Math.abs(first[1]) <= 180
        ? (trajectory as [number, number][]).map(([lat, lng]) => [lng, lat])
        : (trajectory as [number, number][]);

    const line: LineString = {
      type: 'LineString',
      coordinates: asLngLat,
    };
    return line;
  }

  return null;
}

function greatCircleGeoJson(origin: Airport, destination: Airport): Feature<LineString> | null {
  if (!hasUsableCoords(origin) || !hasUsableCoords(destination)) return null;

  const start = turf.point([origin.lng, origin.lat]);
  const end = turf.point([destination.lng, destination.lat]);

  try {
    return turf.greatCircle(start, end, { npoints: 100 }) as Feature<LineString>;
  } catch {
    // Fallback for antipodal / degenerate cases
    return turf.lineString([
      [origin.lng, origin.lat],
      [destination.lng, destination.lat],
    ]);
  }
}

function getFlightPathGeoJson(flight: Flight): GeoJsonObject | null {
  const fromTrajectory = trajectoryToGeoJson(flight.trajectory);
  if (fromTrajectory) return fromTrajectory;
  return greatCircleGeoJson(flight.originAirport, flight.destinationAirport);
}

export default function FlightMap({
  flights = [],
  selectedFlight,
  selectedAirport,
  height = '100%',
  showAllFlights = true,
}: FlightMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const navigate = useNavigate();

  const getMapCenter = (): [number, number] => {
    if (selectedFlight) {
      const midLat = (selectedFlight.originAirport.lat + selectedFlight.destinationAirport.lat) / 2;
      const midLng = (selectedFlight.originAirport.lng + selectedFlight.destinationAirport.lng) / 2;
      return [midLat, midLng];
    }
    if (selectedAirport) {
      return [selectedAirport.lat, selectedAirport.lng];
    }
    if (flights.length > 0) {
      const allLats = flights.flatMap((f) => [f.originAirport.lat, f.destinationAirport.lat]);
      const allLngs = flights.flatMap((f) => [f.originAirport.lng, f.destinationAirport.lng]);
      const centerLat = (Math.max(...allLats) + Math.min(...allLats)) / 2;
      const centerLng = (Math.max(...allLngs) + Math.min(...allLngs)) / 2;
      return [centerLat, centerLng];
    }
    return [51.505, -0.09];
  };

  const getZoom = (): number => {
    if (selectedFlight || selectedAirport) {
      return 6;
    }
    return 3;
  };

  const center = getMapCenter();
  const zoom = getZoom();

  const airports = new Map<string, Airport>();
  flights.forEach((flight) => {
    airports.set(flight.originAirport.IATAcode, flight.originAirport);
    airports.set(flight.destinationAirport.IATAcode, flight.destinationAirport);
  });
  if (selectedFlight) {
    airports.set(selectedFlight.originAirport.IATAcode, selectedFlight.originAirport);
    airports.set(selectedFlight.destinationAirport.IATAcode, selectedFlight.destinationAirport);
  }
  if (selectedAirport) {
    airports.set(selectedAirport.IATAcode, selectedAirport);
  }

  return (
    <div style={{ height, width: '100%', position: 'relative' }}>
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        ref={mapRef}
      >
        <MapController center={center} zoom={zoom} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {showAllFlights &&
          flights.map((flight) => {
            const path = getFlightPathGeoJson(flight);
            if (!path) return null;

            const isSelected = selectedFlight?.id === flight.id;
            const isGreatCircle = isEmptyTrajectory(flight.trajectory);

            return (
              <GeoJSON
                key={`flight-path-${flight.id}`}
                data={path}
                pathOptions={{
                  color: isSelected ? '#ff0000' : '#1976d2',
                  weight: isSelected ? 4 : 2,
                  opacity: 0.7,
                  dashArray: isGreatCircle ? '6 8' : undefined,
                }}
                eventHandlers={{
                  mouseover: (e) => {
                    const layer = e.target;
                    layer.setStyle({
                      weight: 4,
                      opacity: 1,
                    });
                  },
                  mouseout: (e) => {
                    const layer = e.target;
                    layer.setStyle({
                      weight: isSelected ? 4 : 2,
                      opacity: 0.7,
                      dashArray: isGreatCircle ? '6 8' : undefined,
                    });
                  },
                }}
              >
                <Popup>
                  <div>
                    <strong>{flight.flightNumber}</strong>
                    <br />
                    {flight.originAirport.city} → {flight.destinationAirport.city}
                    <br />
                    {flight.departureTime?.toLocaleDateString()}
                    {isGreatCircle && (
                      <>
                        <br />
                        <em>Estimated great-circle path</em>
                      </>
                    )}
                  </div>
                </Popup>
              </GeoJSON>
            );
          })}

        {selectedFlight &&
          (() => {
            const path = getFlightPathGeoJson(selectedFlight);
            if (!path) return null;
            const isGreatCircle = isEmptyTrajectory(selectedFlight.trajectory);

            return (
              <GeoJSON
                key={`selected-flight-path-${selectedFlight.id}`}
                data={path}
                pathOptions={{
                  color: '#ff0000',
                  weight: 4,
                  opacity: 1,
                  dashArray: isGreatCircle ? '6 8' : undefined,
                }}
              />
            );
          })()}

        {Array.from(airports.values()).map((airport) => (
          <Marker
            key={airport.IATAcode}
            position={[airport.lat, airport.lng]}
            eventHandlers={{
              click: () => {
                navigate(`/airport/${airport.IATAcode}`);
              },
            }}
          >
            <Popup>
              <div
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/airport/${airport.IATAcode}`)}
              >
                <strong>{airport.IATAcode}</strong>
                <br />
                {airport.city}
                {airport.name && (
                  <>
                    <br />
                    {airport.name}
                  </>
                )}
                <br />
                <small style={{ color: '#1976d2' }}>Click to view details</small>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
