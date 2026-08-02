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

  const flightId = id ? Number.parseInt(id, 10) : NaN;

  useEffect(() => {
    if (!Number.isFinite(flightId)) return;
    void fetchFlightDetailsFromAPI(flightId);
  }, [flightId, fetchFlightDetailsFromAPI]);

  if (!Number.isFinite(flightId)) {
    return (
      <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
        <Alert severity="error">Invalid flight id</Alert>
      </Container>
    );
  }

  if (isLoading || (!selectedFlight && !error)) {
    return (
      <Container maxWidth="xl" sx={{ mt: 4, mb: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!selectedFlight || selectedFlight.id !== flightId) {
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

  const airlineLabel = selectedFlight.airline?.name;
  const airlineFlag = selectedFlight.airline?.registartionCountryISO2
    ? getFlagEmoji(selectedFlight.airline.registartionCountryISO2)
    : '';
  const dateLabel = selectedFlight.departureTime?.toLocaleDateString('pl-PL');
  const subtitleParts = [
    dateLabel,
    airlineLabel ? `${airlineLabel}${airlineFlag ? ` ${airlineFlag}` : ''}` : null,
    selectedFlight.callsign ? `Callsign ${selectedFlight.callsign}` : null,
  ].filter(Boolean);

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <IconButton onClick={() => navigate('/flights')} sx={{ mr: 2 }}>
          <ArrowBack />
        </IconButton>
        <Breadcrumbs />
      </Box>

      <Typography variant="h4" gutterBottom>
        {selectedFlight.flightNumber}: {selectedFlight.originAirport.IATAcode} → {selectedFlight.destinationAirport.IATAcode}
      </Typography>
      {subtitleParts.length > 0 && (
        <Typography variant="subtitle1" color="text.secondary" gutterBottom>
          {subtitleParts.join(' • ')}
        </Typography>
      )}

      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3, mt: 2 }}>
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

        <Box sx={{ flex: { xs: '1', md: '1' } }}>
          <StatisticCards flight={selectedFlight} />
        </Box>
      </Box>

      <Box sx={{ mt: 3 }}>
        <TelemetryChart
          flight={selectedFlight}
          selectedTimeIndex={selectedTimeIndex}
          onTimeIndexChange={setSelectedTimeIndex}
        />
      </Box>
    </Container>
  );
}
