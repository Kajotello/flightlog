import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Typography, Paper, Box, IconButton, CircularProgress, Alert } from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import FlightMap from '../components/map/FlightMap';
import TelemetryChart from '../components/flight/TelemetryChart';
import { getFlagEmoji } from '../utils/flagEmoji';
import StatisticCards from '../components/flight/StatisticCards';
import Breadcrumbs from '../components/layout/Breadcrumbs';

export default function FlightDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isLoading = useFlightStore((state) => state.isLoading);
  const error = useFlightStore((state) => state.error);
  const fetchFlightDetailsFromAPI = useFlightStore((state) => state.fetchFlightById);
  const selectedFlight = useFlightStore((state) => state.selectedFlight);
  const [selectedTimeIndex, setSelectedTimeIndex] = useState<number | undefined>();

  useEffect(() => {
      fetchFlightDetailsFromAPI(parseInt(id));
  }, [id, fetchFlightDetailsFromAPI]);

  // useEffect(() => {
  //   if (!isLoading && (selectedFlight === undefined || selectedFlight === null)) {
  //     navigate('/flights');
  //   }
  // }, [flight, flights.length, isLoading, navigate]);

  if (isLoading) {
    return (
      <Container maxWidth="xl" sx={{ mt: 4, mb: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!selectedFlight) {
    return (
      <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Typography variant="h5">Flight not found</Typography>
      </Container>
    );
  }

  console.log(selectedFlight)
  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <IconButton onClick={() => navigate('/flights')} sx={{ mr: 2 }}>
          <ArrowBack />
        </IconButton>
        <Breadcrumbs />
      </Box>
      
      <Typography variant="h4" gutterBottom>
        {selectedFlight.flightNumber}: {selectedFlight.origin.airport.IATAcode} → {selectedFlight.destination.airport.IATAcode}
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" gutterBottom>
        {selectedFlight.departureTime?.toLocaleDateString('pl-PL')} • {selectedFlight.airline.name} {getFlagEmoji(selectedFlight.airline.registartionCountryISO2)}
      </Typography>

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3, mt: 2 }}>
        {/* Map */}
        <Box sx={{ flex: { xs: '1', md: '2' } }}>
          <Paper sx={{ p: 2, mb: 3 }}>
            <Box sx={{ height: '500px' }}>
              <FlightMap
                selectedFlight={selectedFlight}
                height="500px"
                showAllFlights={false}
              />
            </Box>
          </Paper>
        </Box>

        {/* Environmental Impact */}
        <Box sx={{ flex: { xs: '1', md: '1' } }}>
          <StatisticCards flight={selectedFlight} />
        </Box>
      </Box>

      {/* Telemetry Chart */}
      <Box sx={{ mt: 3 }}>
        <TelemetryChart
          flight={selectedFlight}
          selectedTimeIndex={selectedTimeIndex}
          onTimeIndexChange={setSelectedTimeIndex}
        />
      </Box>

      {/* Timeline
      <Box sx={{ mt: 3 }}>
        <FlightTimeline flight={flight} />
      </Box> */}
    </Container>
  );
}

