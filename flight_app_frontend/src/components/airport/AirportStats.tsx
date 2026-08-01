import { Paper, Typography, Box, List, ListItem, ListItemText } from '@mui/material';
import type { Flight, Airport } from '../../types';

interface AirportStatsProps {
  airport: Airport;
  flights: Flight[];
}

export default function AirportStats({ airport, flights }: AirportStatsProps) {
  const departures = flights.filter((f) => f.originAirport.IATAcode === airport.IATAcode);
  const arrivals = flights.filter((f) => f.destinationAirport.IATAcode === airport.IATAcode);

  // Top connections
  const connections = new Map<string, number>();
  departures.forEach((flight) => {
    const dest = flight.destinationAirport.IATAcode;
    connections.set(dest, (connections.get(dest) || 0) + 1);
  });
  const topConnections = Array.from(connections.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // Airlines breakdown
  const airlines = new Map<string, number>();
  [...departures, ...arrivals].forEach((flight) => {
    if (flight.airline?.name) {
      airlines.set(flight.airline.name, (airlines.get(flight.airline.name) || 0) + 1);
    }
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3 }}>
      <Paper sx={{ p: 3, flex: 1 }}>
        <Typography variant="h6" gutterBottom>
          Airport Statistics
        </Typography>
        <Box sx={{ mt: 2 }}>
          <Typography variant="body1">
            <strong>Departures:</strong> {departures.length}
          </Typography>
          <Typography variant="body1" sx={{ mt: 1 }}>
            <strong>Arrivals:</strong> {arrivals.length}
          </Typography>
          <Typography variant="body1" sx={{ mt: 1 }}>
            <strong>Total Flights:</strong> {departures.length + arrivals.length}
          </Typography>
        </Box>
      </Paper>

      <Paper sx={{ p: 3, flex: 1 }}>
        <Typography variant="h6" gutterBottom>
          Top Connections
        </Typography>
        {topConnections.length > 0 ? (
          <List>
            {topConnections.map(([code, count]) => (
              <ListItem key={code}>
                <ListItemText
                  primary={code}
                  secondary={`${count} flight${count > 1 ? 's' : ''}`}
                />
              </ListItem>
            ))}
          </List>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            No connections found
          </Typography>
        )}
      </Paper>

      {airlines.size > 0 && (
        <Paper sx={{ p: 3, width: '100%' }}>
          <Typography variant="h6" gutterBottom>
            Airlines
          </Typography>
          <List>
            {Array.from(airlines.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([airline, count]) => (
                <ListItem key={airline}>
                  <ListItemText
                    primary={airline}
                    secondary={`${count} flight${count > 1 ? 's' : ''}`}
                  />
                </ListItem>
              ))}
          </List>
        </Paper>
      )}
    </Box>
  );
}

