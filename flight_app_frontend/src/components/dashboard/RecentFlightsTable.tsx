import { useNavigate } from 'react-router-dom';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  Chip,
} from '@mui/material';
import type { Flight } from '../../types';

interface RecentFlightsTableProps {
  flights: Flight[];
}

export default function RecentFlightsTable({ flights }: RecentFlightsTableProps) {
  const navigate = useNavigate();
  const recentFlights = flights.sort((a, b) => b.arrivalTime.getTime() - a.arrivalTime.getTime()).slice(0, 5);

  if (recentFlights.length === 0) {
    return (
      <Paper sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="body1" color="text.secondary">
          No flights logged yet. Add your first flight to get started!
        </Typography>
      </Paper>
    );
  }

  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Date</TableCell>
            <TableCell>Flight</TableCell>
            <TableCell>Route</TableCell>
            <TableCell>Distance</TableCell>
            <TableCell>Airline</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {recentFlights.map((flight) => (
            <TableRow
              key={flight.id}
              hover
              sx={{ cursor: 'pointer' }}
              onClick={() => navigate(`/flight/${flight.id}`)}
            >
              <TableCell>
                {flight.departureTime.toLocaleDateString('pl-PL')}
              </TableCell>
              <TableCell>
                <Chip label={flight.flightNumber} size="small" />
              </TableCell>
              <TableCell>
                <span
                  style={{ cursor: 'pointer', color: '#1976d2', textDecoration: 'underline' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/airport/${flight.origin.airport.IATAcode}`);
                  }}
                >
                  {flight.origin.airport.IATAcode}
                </span>
                {' → '}
                <span
                  style={{ cursor: 'pointer', color: '#1976d2', textDecoration: 'underline' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/airport/${flight.destination.airport.IATAcode}`);
                  }}
                >
                  {flight.destination.airport.IATAcode}
                </span>
              </TableCell>
              <TableCell>{Math.round(flight.distance / 1000)} km</TableCell>
              <TableCell>{flight.airline.ICAOCode || 'N/A'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

