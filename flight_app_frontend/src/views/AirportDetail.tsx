import { useParams, useNavigate } from 'react-router-dom';
import { Container, Typography, Paper, Box, IconButton } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import { airports } from '../utils/mockData';
import FlightMap from '../components/map/FlightMap';
import AirportStats from '../components/airport/AirportStats';
import Breadcrumbs from '../components/layout/Breadcrumbs';

export default function AirportDetail() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const flights = useFlightStore((state) => state.flights);

  const airport = airports.find((a) => a.code === code?.toUpperCase());

  if (!airport) {
    return (
      <Container>
        <Typography>Airport not found</Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <IconButton onClick={() => navigate('/airports')} sx={{ mr: 2 }}>
          <ArrowBack />
        </IconButton>
        <Breadcrumbs />
      </Box>
      
      <Typography variant="h4" gutterBottom>
        {airport.code} - {airport.name || airport.city}
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" gutterBottom>
        {airport.city}, {airport.country || 'N/A'}
      </Typography>

      <Box sx={{ mt: 3 }}>
        <Paper sx={{ p: 2, mb: 3 }}>
          <Box sx={{ height: '500px' }}>
            <FlightMap
              selectedAirport={airport}
              flights={flights}
              height="500px"
            />
          </Box>
        </Paper>

        <AirportStats airport={airport} flights={flights} />
      </Box>
    </Container>
  );
}

