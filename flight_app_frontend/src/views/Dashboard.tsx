import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container, Fab, Box, Typography, CircularProgress, Alert } from '@mui/material';
import { Add } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import FullscreenMap from '../components/map/FullscreenMap';
import StatsCards from '../components/dashboard/StatsCards';
import RecentFlightsTable from '../components/dashboard/RecentFlightsTable';
import Breadcrumbs from '../components/layout/Breadcrumbs';

export default function Dashboard() {
  const navigate = useNavigate();
  const flights = useFlightStore((state) => state.flights);
  const isLoading = useFlightStore((state) => state.isLoading);
  const error = useFlightStore((state) => state.error);
  const fetchFlightsFromAPI = useFlightStore((state) => state.fetchFlightsFromAPI);

  useEffect(() => {
    fetchFlightsFromAPI();
  }, [fetchFlightsFromAPI]);

  if (isLoading && flights.length === 0) {
    return (
      <Container maxWidth="xl" sx={{ mt: 4, mb: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth={false} sx={{ mt: 4, mb: 4 }}>
      <Breadcrumbs />
      <Typography variant="h4" gutterBottom>
        Dashboard
      </Typography>
      
      {error && (
        <Alert severity="error" sx={{ mt: 2, mb: 2 }}>
          {error}
        </Alert>
      )}
      
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: 3, mt: 2 }}>
        {/* Left Panel - Map */}
        <Box sx={{ flex: 0.7, minHeight: '80vh' }}>
          <FullscreenMap flights={flights} />
        </Box>
        
        {/* Right Panel - Stats */}
        <Box sx={{flex: 1, display: 'flex', flexDirection: 'column'}}>
          <Box  >
            <StatsCards flights={flights} />
          </Box>
   
          {/* Bottom Section - Recent Flights */}
          <Box sx={{ mt: 10 }}>
            <Typography variant="h5" gutterBottom>
              Recent Flights
            </Typography>
            <RecentFlightsTable flights={flights} />
          </Box>
        </Box>
      </Box>
      
      {/* FAB for adding new flight */}
      <Fab
        color="primary"
        aria-label="add"
        sx={{
          position: 'fixed',
          bottom: 32,
          right: 32,
        }}
        onClick={() => navigate('/add-flight')}
      >
        <Add />
      </Fab>
    </Container>
  );
}

