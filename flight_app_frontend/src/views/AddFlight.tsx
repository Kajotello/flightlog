import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  TextField,
  Button,
  Typography,
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Alert,
  CircularProgress,
} from '@mui/material';
import { Search, Cancel } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import { generateMockFlights } from '../utils/mockData';
import { searchAirports, fetchAirportByIata, fetchAirportByIcao, type BackendAirport } from '../utils/api';
import { mapBackendAirportToFrontend } from '../utils/flightMapper';
import type { Flight } from '../types';
import FlightMap from '../components/map/FlightMap';
import Breadcrumbs from '../components/layout/Breadcrumbs';

export default function AddFlight() {
  const navigate = useNavigate();
  const createFlight = useFlightStore((state) => state.createFlight);
  const isLoading = useFlightStore((state) => state.isLoading);
  
  const [callsign, setCallsign] = useState('');
  const [departureAirport, setDepartureAirport] = useState('');
  const [arrivalAirport, setArrivalAirport] = useState('');
  const [groundSpeed, setGroundSpeed] = useState('');
  const [verticalSpeed, setVerticalSpeed] = useState('');
  const [track, setTrack] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<BackendAirport[]>([]);
  const [selectedDepartureAirport, setSelectedDepartureAirport] = useState<BackendAirport | null>(null);
  const [selectedArrivalAirport, setSelectedArrivalAirport] = useState<BackendAirport | null>(null);
  const [previewFlight, setPreviewFlight] = useState<Flight | null>(null);
  const [error, setError] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Search airports using backend API
  const searchAirportsAPI = async () => {
    if (!searchQuery.trim()) {
      setError('Please enter a search term');
      return;
    }

    setError('');
    setIsSearching(true);
    
    try {
      const results = await searchAirports(searchQuery);
      setSearchResults(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to search airports');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Fetch airport by code (IATA or ICAO)
  const fetchAirport = async (code: string) => {
    try {
      if (code.length === 3) {
        return await fetchAirportByIata(code);
      } else if (code.length === 4) {
        return await fetchAirportByIcao(code);
      }
      return null;
    } catch (err) {
      console.error('Failed to fetch airport:', err);
      return null;
    }
  };

  const handleSelectDepartureAirport = async (airport: BackendAirport) => {
    setSelectedDepartureAirport(airport);
    setDepartureAirport(airport.iata_code || airport.icao_code);
    updatePreview();
  };

  const handleSelectArrivalAirport = async (airport: BackendAirport) => {
    setSelectedArrivalAirport(airport);
    setArrivalAirport(airport.iata_code || airport.icao_code);
    updatePreview();
  };

  // Update preview flight when airports are selected
  const updatePreview = () => {
    if (selectedDepartureAirport && selectedArrivalAirport) {
      const origin = mapBackendAirportToFrontend(selectedDepartureAirport);
      const destination = mapBackendAirportToFrontend(selectedArrivalAirport);
      
      // Check if coordinates are valid
      if (!origin.lat || !origin.lng || !destination.lat || !destination.lng) {
        setPreviewFlight(null);
        return;
      }
      
      // Generate simple trajectory
      const trajectory: [number, number][] = [];
      const numPoints = 50;
      for (let i = 0; i <= numPoints; i++) {
        const t = i / numPoints;
        const lat = origin.lat + (destination.lat - origin.lat) * t;
        const lng = origin.lng + (destination.lng - origin.lng) * t;
        trajectory.push([lat, lng]);
      }

      // Calculate distance
      const R = 6371; // Earth's radius in km
      const dLat = (destination.lat - origin.lat) * Math.PI / 180;
      const dLng = (destination.lng - origin.lng) * Math.PI / 180;
      const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(origin.lat * Math.PI / 180) * Math.cos(destination.lat * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = Math.round(R * c);

      const preview: Flight = {
        id: 'preview',
        flightNumber: callsign || 'PREVIEW',
        origin,
        destination,
        date: new Date().toISOString().split('T')[0],
        distance,
        trajectory,
        telemetry: [],
      };
      setPreviewFlight(preview);
    } else {
      setPreviewFlight(null);
    }
  };

  const handleConfirm = async () => {
    if (!callsign || !selectedDepartureAirport || !selectedArrivalAirport) {
      setError('Please fill in all required fields and select airports');
      return;
    }

    // Check if airports have runways
    if (!selectedDepartureAirport.runways || selectedDepartureAirport.runways.length === 0) {
      setError('Departure airport has no runways available');
      return;
    }
    if (!selectedArrivalAirport.runways || selectedArrivalAirport.runways.length === 0) {
      setError('Arrival airport has no runways available');
      return;
    }

    setError('');
    
    try {
      // Use first runway for each airport (in a real app, user would select)
      const departureRunwayId = selectedDepartureAirport.runways[0].id;
      const arrivalRunwayId = selectedArrivalAirport.runways[0].id;

      // Generate trajectory string as LINESTRING WKT format
      // Create a simple trajectory with multiple points for better representation
      const origin = mapBackendAirportToFrontend(selectedDepartureAirport);
      const destination = mapBackendAirportToFrontend(selectedArrivalAirport);
      
      // Generate trajectory points
      const trajectoryPoints: string[] = [];
      const numPoints = 10; // Use fewer points for WKT string
      for (let i = 0; i <= numPoints; i++) {
        const t = i / numPoints;
        const lat = origin.lat + (destination.lat - origin.lat) * t;
        const lng = origin.lng + (destination.lng - origin.lng) * t;
        trajectoryPoints.push(`${lng} ${lat}`);
      }
      const trajectoryString = `LINESTRING(${trajectoryPoints.join(', ')})`;

      await createFlight({
        callsign,
        trajectory: trajectoryString,
        ground_speed_reported: groundSpeed || '0',
        vertical_speed_reported: verticalSpeed || '0',
        track_reported: track || '0',
        departure_runway_id: departureRunwayId,
        arrival_runway_id: arrivalRunwayId,
      });

      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create flight');
    }
  };

  const handleCancel = () => {
    navigate('/');
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Breadcrumbs />
      <Typography variant="h4" gutterBottom>
        Add New Flight
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mt: 2, mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3, mt: 2 }}>
        {/* Left Panel - Flight Details */}
        <Box sx={{ flex: 1 }}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Flight Details
            </Typography>
            
            <Box component="form" sx={{ mb: 3 }}>
              <TextField
                fullWidth
                label="Callsign / Flight Number"
                required
                value={callsign}
                onChange={(e) => {
                  setCallsign(e.target.value);
                  updatePreview();
                }}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                label="Departure Airport (IATA/ICAO)"
                value={departureAirport}
                onChange={(e) => setDepartureAirport(e.target.value)}
                onBlur={async () => {
                  if (departureAirport.trim()) {
                    const airport = await fetchAirport(departureAirport.trim().toUpperCase());
                    if (airport) {
                      handleSelectDepartureAirport(airport);
                    }
                  }
                }}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                label="Arrival Airport (IATA/ICAO)"
                value={arrivalAirport}
                onChange={(e) => setArrivalAirport(e.target.value)}
                onBlur={async () => {
                  if (arrivalAirport.trim()) {
                    const airport = await fetchAirport(arrivalAirport.trim().toUpperCase());
                    if (airport) {
                      handleSelectArrivalAirport(airport);
                    }
                  }
                }}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                label="Ground Speed (optional)"
                value={groundSpeed}
                onChange={(e) => setGroundSpeed(e.target.value)}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                label="Vertical Speed (optional)"
                value={verticalSpeed}
                onChange={(e) => setVerticalSpeed(e.target.value)}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                label="Track (optional)"
                value={track}
                onChange={(e) => setTrack(e.target.value)}
                sx={{ mb: 2 }}
              />
            </Box>

            <Box sx={{ mb: 3 }}>
              <TextField
                fullWidth
                label="Search Airports"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ mb: 2 }}
              />
              <Button
                variant="outlined"
                startIcon={<Search />}
                onClick={searchAirportsAPI}
                fullWidth
                disabled={isSearching}
              >
                {isSearching ? <CircularProgress size={20} /> : 'Search Airports'}
              </Button>
            </Box>

            {searchResults.length > 0 && (
              <>
                <Typography variant="subtitle1" gutterBottom>
                  Search Results
                </Typography>
                <List sx={{ maxHeight: 200, overflow: 'auto', mb: 2 }}>
                  {searchResults.map((airport) => (
                    <ListItem key={airport.id} disablePadding>
                      <ListItemButton
                        onClick={() => {
                          if (!selectedDepartureAirport) {
                            handleSelectDepartureAirport(airport);
                          } else if (!selectedArrivalAirport) {
                            handleSelectArrivalAirport(airport);
                          }
                        }}
                      >
                        <ListItemText
                          primary={`${airport.iata_code || airport.icao_code} - ${airport.name}`}
                          secondary={`${airport.municipality}, ${airport.iso_country}`}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              </>
            )}

            {selectedDepartureAirport && (
              <Alert severity="success" sx={{ mb: 1 }}>
                Departure: {selectedDepartureAirport.iata_code || selectedDepartureAirport.icao_code} - {selectedDepartureAirport.name}
              </Alert>
            )}
            {selectedArrivalAirport && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Arrival: {selectedArrivalAirport.iata_code || selectedArrivalAirport.icao_code} - {selectedArrivalAirport.name}
              </Alert>
            )}

            <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
              <Button
                variant="contained"
                color="primary"
                onClick={handleConfirm}
                fullWidth
                disabled={!callsign || !selectedDepartureAirport || !selectedArrivalAirport || isLoading}
              >
                {isLoading ? <CircularProgress size={20} /> : 'Create Flight'}
              </Button>
              <Button
                variant="outlined"
                startIcon={<Cancel />}
                onClick={handleCancel}
              >
                Cancel
              </Button>
            </Box>
          </Paper>
        </Box>

        {/* Right Panel - Preview Map */}
        <Box sx={{ flex: 1 }}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Preview
            </Typography>
            {previewFlight ? (
              <Box sx={{ height: '500px', mt: 2 }}>
                <FlightMap
                  selectedFlight={previewFlight}
                  height="500px"
                  showAllFlights={false}
                />
              </Box>
            ) : (
              <Box
                sx={{
                  height: '500px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mt: 2,
                }}
              >
                <Typography variant="body1" color="text.secondary">
                  Select departure and arrival airports to preview the route
                </Typography>
              </Box>
            )}
          </Paper>
        </Box>
      </Box>
    </Container>
  );
}

