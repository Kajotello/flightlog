import { Box, Card, CardContent, Typography } from '@mui/material';
import type { Flight } from '../../types';

interface StatsCardsProps {
  flights: Flight[];
}

export default function StatsCards({ flights }: StatsCardsProps) {
  const totalDistance = Math.round(flights.reduce((sum, flight) => sum + flight.distance / 1000, 0));
  const totalFlights = flights.length;
  
  const uniqueCountries = new Set<string>();
  flights.forEach(flight => {
    if (flight.origin.airport.country) uniqueCountries.add(flight.origin.airport.country);
    if (flight.destination.airport.country) uniqueCountries.add(flight.destination.airport.country);
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 3 }}>
      <Card sx={{ flex: 1 }}>
        <CardContent>
          <Typography variant="h5" color="text.secondary" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <span>🌍</span> Total Distance
          </Typography>
          <Typography variant="h3">
            {totalDistance.toLocaleString()} km
          </Typography>
        </CardContent>
      </Card>
      <Card sx={{ flex: 1 }}>
        <CardContent>
          <Typography variant="h5"  color="text.secondary" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <span>✈️</span> Total Flights
          </Typography>
          <Typography variant="h3">{totalFlights}</Typography>
        </CardContent>
      </Card>
      <Card sx={{ flex: 1 }}>
        <CardContent>
          <Typography variant="h5" color="text.secondary" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <span>🗺️</span> Unique Countries
          </Typography>
          <Typography variant="h3">{uniqueCountries.size}</Typography>
        </CardContent>
      </Card>
    </Box>
  );
}

