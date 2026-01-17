import { Paper, Typography, Box } from '@mui/material';
import type { Flight } from '../../types';

interface EnvironmentalImpactProps {
  flight: Flight;
}

export default function EnvironmentalImpact({ flight }: EnvironmentalImpactProps) {
  // Rough estimate: ~90 kg CO2 per 100 km for short-haul, ~80 kg for long-haul
  // Using average of 85 kg per 100 km
  const co2PerKm = 0.85; // kg CO2 per km
  const estimatedCO2 = Math.round(flight.distance * co2PerKm);

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Environmental Impact
      </Typography>
      <Box sx={{ mt: 2 }}>
        <Typography variant="body1" color="text.secondary">
          Estimated CO₂ Emissions
        </Typography>
        <Typography variant="h4" color="primary">
          {estimatedCO2.toLocaleString()} kg
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          Based on average emissions for {flight.aircraft || 'commercial aircraft'} on a {flight.distance} km route
        </Typography>
      </Box>
    </Paper>
  );
}

