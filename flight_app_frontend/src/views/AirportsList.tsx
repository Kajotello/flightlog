import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  TextField,
  Box,
  Card,
  CardContent,
  InputAdornment,
  Paper,
} from '@mui/material';
import { Search, FlightTakeoff, FlightLand } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import { airports } from '../utils/mockData';
import Breadcrumbs from '../components/layout/Breadcrumbs';

export default function AirportsList() {
  const navigate = useNavigate();
  const flights = useFlightStore((state) => state.flights);
  const [searchQuery, setSearchQuery] = useState('');

  const airportsWithStats = useMemo(() => {
    return airports.map((airport) => {
      const departures = flights.filter((f) => f.originAirport.IATAcode === airport.IATAcode);
      const arrivals = flights.filter((f) => f.destinationAirport.IATAcode === airport.IATAcode);
      return {
        ...airport,
        departures: departures.length,
        arrivals: arrivals.length,
        totalFlights: departures.length + arrivals.length,
      };
    });
  }, [flights]);

  const filteredAirports = useMemo(() => {
    if (!searchQuery.trim()) {
      return airportsWithStats;
    }

    const query = searchQuery.toLowerCase();
    return airportsWithStats.filter(
      (airport) =>
        airport.code.toLowerCase().includes(query) ||
        airport.city.toLowerCase().includes(query) ||
        airport.name?.toLowerCase().includes(query) ||
        airport.country?.toLowerCase().includes(query)
    );
  }, [airportsWithStats, searchQuery]);

  return (
    <Container maxWidth="xl" sx={{ mt: 2, mb: 2, px: { xs: 2, sm: 3 } }}>
      <Breadcrumbs />
      <Typography variant="h4" gutterBottom sx={{ mb: 1 }}>
        All Airports
      </Typography>

      <Box sx={{ mb: 3 }}>
        <TextField
          fullWidth
          placeholder="Search by airport code, city, name, or country..."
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

      {filteredAirports.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="body1" color="text.secondary">
            No airports found matching your search.
          </Typography>
        </Paper>
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            {filteredAirports.map((airport) => (
              <Box key={airport.code} sx={{ width: { xs: '100%', sm: 'calc(50% - 8px)', md: 'calc(33.333% - 11px)', lg: 'calc(25% - 12px)' } }}>
                <Card
                  sx={{
                    height: '100%',
                    cursor: 'pointer',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      boxShadow: 6,
                    },
                  }}
                  onClick={() => navigate(`/airport/${airport.code}`)}
                >
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      {airport.code}
                    </Typography>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      {airport.name || airport.city}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      {airport.city}, {airport.country || 'N/A'}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <FlightTakeoff fontSize="small" color="primary" />
                        <Typography variant="body2">
                          {airport.departures}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <FlightLand fontSize="small" color="secondary" />
                        <Typography variant="body2">
                          {airport.arrivals}
                        </Typography>
                      </Box>
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                      Total: {airport.totalFlights} flights
                    </Typography>
                  </CardContent>
                </Card>
              </Box>
            ))}
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Showing {filteredAirports.length} of {airports.length} airports
          </Typography>
        </>
      )}
    </Container>
  );
}

