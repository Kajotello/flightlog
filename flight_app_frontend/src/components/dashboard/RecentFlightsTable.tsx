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
import { getFlightDistanceKm } from '../../utils/flightDistance';

interface RecentFlightsTableProps {
  flights: Flight[];
}

function RecentFlightsTable({ flights }: RecentFlightsTableProps) {
  const navigate = useNavigate();
  const recentFlights = [...flights]
    .sort((a, b) => {
      const aTime = a.arrivalTime?.getTime() ?? a.departureTime?.getTime() ?? 0;
      const bTime = b.arrivalTime?.getTime() ?? b.departureTime?.getTime() ?? 0;
      return bTime - aTime;
    })
    .slice(0, 5);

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
          {recentFlights.map((flight) => {
            const distanceKm = getFlightDistanceKm(flight);
            return (
              <TableRow
                key={flight.id}
                hover
                sx={{ cursor: 'pointer' }}
                onClick={() => navigate(`/flight/${flight.id}`)}
              >
                <TableCell>
                  {flight.departureTime?.toLocaleDateString('pl-PL') ?? '—'}
                </TableCell>
                <TableCell>
                  <Chip label={flight.flightNumber} size="small" />
                </TableCell>
                <TableCell>
                  <span
                    style={{ cursor: 'pointer', color: '#1976d2', textDecoration: 'underline' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/airport/${flight.originAirport.IATAcode}`);
                    }}
                  >
                    {flight.originAirport.IATAcode}
                  </span>
                  {' → '}
                  <span
                    style={{ cursor: 'pointer', color: '#1976d2', textDecoration: 'underline' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/airport/${flight.destinationAirport.IATAcode}`);
                    }}
                  >
                    {flight.destinationAirport.IATAcode}
                  </span>
                </TableCell>
                <TableCell>
                  {distanceKm != null ? `${Math.round(distanceKm)} km` : '—'}
                </TableCell>
                <TableCell>{flight.airline?.ICAOCode || 'N/A'}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default RecentFlightsTable;
