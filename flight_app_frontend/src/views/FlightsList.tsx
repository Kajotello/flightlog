import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  TextField,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  InputAdornment,
  CircularProgress,
  Alert,
} from '@mui/material';
import { Search } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import Breadcrumbs from '../components/layout/Breadcrumbs';

export default function FlightsList() {
  const navigate = useNavigate();
  const flights = useFlightStore((state) => state.flights);
  const isLoading = useFlightStore((state) => state.isLoading);
  const error = useFlightStore((state) => state.error);
  const fetchFlightsFromAPI = useFlightStore((state) => state.fetchFlightsFromAPI);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchFlightsFromAPI();
  }, [fetchFlightsFromAPI]);

  const filteredFlights = useMemo(() => {
    if (!searchQuery.trim()) {
      return flights;
    }

    const query = searchQuery.toLowerCase();
    return flights.filter(
      (flight) =>
        flight.flightNumber.toLowerCase().includes(query) ||
        flight.origin.IATAcode.toLowerCase().includes(query) ||
        flight.origin.ICAOcode.toLowerCase().includes(query) ||
        flight.origin.city.toLowerCase().includes(query) ||
        flight.destination.IATAcode.toLowerCase().includes(query) ||
        flight.destination.ICAOcode.toLowerCase().includes(query) ||
        flight.destination.city.toLowerCase().includes(query) ||
        flight.airline?.toLowerCase().includes(query) ||
        flight.aircraft?.toLowerCase().includes(query) ||
        flight.departureTime?.toDateString().includes(query)
    );
  }, [flights, searchQuery]);

  if (isLoading && flights.length === 0) {
    return (
      <Container maxWidth="xl" sx={{ mt: 2, mb: 2, px: { xs: 2, sm: 3 }, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ mt: 2, mb: 2, px: { xs: 2, sm: 3 } }}>
      <Breadcrumbs />
      <Typography variant="h4" gutterBottom sx={{ mb: 1 }}>
        All Flights
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ mb: 3 }}>
        <TextField
          fullWidth
          placeholder="Search by flight number, airport, city, airline, aircraft, or date..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search />
              </InputAdornment>
            ),
          }}
          sx={{ maxWidth: 600 }}
        />
      </Box>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Flight Number</TableCell>
                <TableCell>Route</TableCell>
                <TableCell>Origin</TableCell>
                <TableCell>Destination</TableCell>
                <TableCell>Distance</TableCell>
                <TableCell>Airline</TableCell>
                <TableCell>Aircraft</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredFlights.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    <Typography variant="body1" color="text.secondary">
                      {searchQuery ? 'No flights found matching your search.' : 'No flights logged yet.'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredFlights.map((flight) => (
                  <TableRow
                    key={flight.backendId}
                    hover
                    sx={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/flight/${flight.backendId}`)}
                  >
                    <TableCell>
                      {flight.departureTime?.toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Chip label={flight.flightNumber} size="small" />
                    </TableCell>
                    <TableCell>
                      {flight.origin.IATAcode} → {flight.destination.IATAcode}
                    </TableCell>
                    <TableCell>
                      {flight.origin.city} ({flight.origin.IATAcode})
                    </TableCell>
                    <TableCell>
                      {flight.destination.city} ({flight.destination.IATAcode})
                    </TableCell>
                    <TableCell>{Math.round(flight.distance / 1000)} km</TableCell>
                    <TableCell>{flight.airline || 'N/A'}</TableCell>
                    <TableCell>{flight.aircraft || 'N/A'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {filteredFlights.length > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Showing {filteredFlights.length} of {flights.length} flights
        </Typography>
      )}
    </Container>
  );
}

