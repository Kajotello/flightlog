import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, GeoJSON } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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

// Component to handle map fly-to animation
function MapController({ 
  center, 
  zoom 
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

export default function FlightMap({
  flights = [],
  selectedFlight,
  selectedAirport,
  height = '100%',
  showAllFlights = true,
}: FlightMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const navigate = useNavigate();

  // Calculate center and bounds
  console.log(flights)

  const getMapCenter = (): [number, number] => {
    if (selectedFlight) {
      const midLat = (selectedFlight.origin.airport.lat + selectedFlight.destination.airport.lat) / 2;
      const midLng = (selectedFlight.origin.airport.lng + selectedFlight.destination.airport.lng) / 2;
      return [midLat, midLng];
    }
    if (selectedAirport) {
      return [selectedAirport.lat, selectedAirport.lng];
    }
    if (flights.length > 0) {
      const allLats = flights.flatMap(f => [f.origin.airport.lat, f.destination.airport.lat]);
      const allLngs = flights.flatMap(f => [f.origin.airport.lng, f.destination.airport.lng]);
      const centerLat = (Math.max(...allLats) + Math.min(...allLats)) / 2;
      const centerLng = (Math.max(...allLngs) + Math.min(...allLngs)) / 2;
      return [centerLat, centerLng];
    }
    return [51.505, -0.09]; // Default to London
  };

  const getZoom = (): number => {
    if (selectedFlight || selectedAirport) {
      return 6;
    }
    return 3;
  };

  const center = getMapCenter();
  const zoom = getZoom();

  // Get unique airports
  const airports = new Map<string, Airport>();
  flights.forEach(flight => {
    airports.set(flight.origin.airport.IATAcode, flight.origin.airport);
    airports.set(flight.destination.airport.IATAcode, flight.destination.airport);
  });
  if (selectedFlight) {
    airports.set(selectedFlight.origin.airport.IATAcode, selectedFlight.origin.airport);
    airports.set(selectedFlight.destination.airport.IATAcode, selectedFlight.destination.airport);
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
        
        {/* Render all flight paths */}
        {showAllFlights && flights.map((flight) => {

          return (
            <GeoJSON
              key={flight.id}
              data={flight.trajectory}
              pathOptions={{
                color: selectedFlight?.id === flight.id ? '#ff0000' : '#1976d2',
                weight: selectedFlight?.id === flight.id ? 4 : 2,
                opacity: 0.7,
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
                    weight: selectedFlight?.id === flight.id ? 4 : 2,
                    opacity: 0.7,
                  });
                },
              }}
            >
              <Popup>
                <div>
                  <strong>{flight.flightNumber}</strong>
                  <br />
                  {flight.origin.airport.city} → {flight.destination.airport.city}
                  <br />
                  {flight.departureTime?.toLocaleDateString()}
                  <br />
                </div>
              </Popup>
            </GeoJSON>
          );
        })}
        
        {/* Render selected flight path */}
        {selectedFlight && (() => {

          return (
            <GeoJSON
              data={selectedFlight.trajectory}
              pathOptions={{
                color: '#ff0000',
                weight: 4,
                opacity: 1,
              }}
            />
          );
        })()}
        
        {/* Render airport markers */}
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
              <div style={{ cursor: 'pointer' }} onClick={() => navigate(`/airport/${airport.IATAcode}`)}>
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

