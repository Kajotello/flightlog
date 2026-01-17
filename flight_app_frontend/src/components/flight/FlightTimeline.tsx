import { Paper, Typography, Box } from '@mui/material';
import { FlightTakeoff, FlightLand, Flight } from '@mui/icons-material';
import type { Flight as FlightType } from '../../types';

interface FlightTimelineProps {
  flight: FlightType;
}

export default function FlightTimeline({ flight }: FlightTimelineProps) {
  const departureTime = flight.departureTime
    ? new Date(flight.departureTime).toLocaleTimeString()
    : 'N/A';
  const arrivalTime = flight.arrivalTime
    ? new Date(flight.arrivalTime).toLocaleTimeString()
    : 'N/A';

  const avgAltitude =
    flight.telemetry.reduce((sum, t) => sum + t.altitude, 0) /
    flight.telemetry.length;
  const maxSpeed = Math.max(...flight.telemetry.map((t) => t.speed));

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" gutterBottom>
        Flight Timeline
      </Typography>
      <Box sx={{ mt: 2, display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flex: 1 }}>
          <FlightTakeoff sx={{ mr: 1, color: 'primary.main' }} />
          <Box>
            <Typography variant="subtitle2" color="text.secondary">
              Departure
            </Typography>
            <Typography variant="body1">
              Gate Out: {flight.gateOut || 'N/A'}
            </Typography>
            <Typography variant="body1">
              Take-off: {departureTime}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', flex: 1 }}>
          <Flight sx={{ mr: 1, color: 'primary.main' }} />
          <Box>
            <Typography variant="subtitle2" color="text.secondary">
              Cruise
            </Typography>
            <Typography variant="body1">
              Avg Altitude: {Math.round(avgAltitude).toLocaleString()} ft
            </Typography>
            <Typography variant="body1">
              Top Speed: {maxSpeed} kts
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', flex: 1 }}>
          <FlightLand sx={{ mr: 1, color: 'primary.main' }} />
          <Box>
            <Typography variant="subtitle2" color="text.secondary">
              Arrival
            </Typography>
            <Typography variant="body1">
              Landing: {arrivalTime}
            </Typography>
            <Typography variant="body1">
              Gate In: {flight.gateIn || 'N/A'}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Paper>
  );
}

