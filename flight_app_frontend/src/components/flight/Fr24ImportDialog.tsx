import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import AirportAutocomplete from './AirportAutocomplete';
import type { BackendAirport } from '../../utils/api';
import { buildStraightTrajectory, type ParsedTrajectory } from '../../utils/trajectoryParse';

export interface Fr24MockResult {
  id: string;
  callsign: string;
  number: string;
  airlineIata: string;
  airlineName: string;
  departureIata: string;
  arrivalIata: string;
  scheduledDeparture: Date;
  scheduledArrival: Date;
  startTime: Date;
  endTime: Date;
  registration: string | null;
  origin: { lat: number; lng: number; name: string };
  destination: { lat: number; lng: number; name: string };
  trajectory: ParsedTrajectory;
}

interface Fr24ImportDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (result: Fr24MockResult) => void;
}

const MOCK_AIRPORTS: Record<
  string,
  { lat: number; lng: number; name: string; iata: string }
> = {
  WAW: { lat: 52.1657, lng: 20.9671, name: 'Warsaw Chopin', iata: 'WAW' },
  KRK: { lat: 50.0777, lng: 19.7848, name: 'Kraków John Paul II', iata: 'KRK' },
  LHR: { lat: 51.47, lng: -0.4543, name: 'London Heathrow', iata: 'LHR' },
  CDG: { lat: 49.0097, lng: 2.5479, name: 'Paris Charles de Gaulle', iata: 'CDG' },
  FRA: { lat: 50.0379, lng: 8.5622, name: 'Frankfurt', iata: 'FRA' },
  AMS: { lat: 52.3105, lng: 4.7683, name: 'Amsterdam Schiphol', iata: 'AMS' },
  JFK: { lat: 40.6413, lng: -73.7781, name: 'New York JFK', iata: 'JFK' },
  MAD: { lat: 40.4983, lng: -3.5676, name: 'Madrid Barajas', iata: 'MAD' },
};

function atLocalDate(dateStr: string, hours: number, minutes: number): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, hours, minutes, 0, 0);
}

function buildMockResult(params: {
  id: string;
  callsign: string;
  number: string;
  airlineIata: string;
  airlineName: string;
  dep: string;
  arr: string;
  date: string;
  depHour: number;
  durationHours: number;
  delayMinutes?: number;
  registration?: string | null;
}): Fr24MockResult {
  const origin = MOCK_AIRPORTS[params.dep] ?? MOCK_AIRPORTS.WAW;
  const destination = MOCK_AIRPORTS[params.arr] ?? MOCK_AIRPORTS.LHR;
  const scheduledDeparture = atLocalDate(params.date, params.depHour, 0);
  const scheduledArrival = new Date(
    scheduledDeparture.getTime() + params.durationHours * 60 * 60 * 1000
  );
  const delayMs = (params.delayMinutes ?? 0) * 60 * 1000;
  const startTime = new Date(scheduledDeparture.getTime() + delayMs);
  const endTime = new Date(scheduledArrival.getTime() + delayMs);

  return {
    id: params.id,
    callsign: params.callsign,
    number: params.number,
    airlineIata: params.airlineIata,
    airlineName: params.airlineName,
    departureIata: origin.iata,
    arrivalIata: destination.iata,
    scheduledDeparture,
    scheduledArrival,
    startTime,
    endTime,
    registration: params.registration ?? null,
    origin: { lat: origin.lat, lng: origin.lng, name: origin.name },
    destination: {
      lat: destination.lat,
      lng: destination.lng,
      name: destination.name,
    },
    trajectory: buildStraightTrajectory(origin, destination, startTime, endTime),
  };
}

function mockSearchByNumber(date: string, flightNumber: string): Fr24MockResult[] {
  const number = flightNumber.trim().toUpperCase() || 'LO391';
  const airlineIata = number.slice(0, 2).replace(/[^A-Z]/g, '') || 'LO';
  const digitPart = number.replace(/^[A-Z]{1,3}/, '') || '391';

  return [
    buildMockResult({
      id: `${number}-a`,
      callsign: `${airlineIata}${digitPart}`,
      number,
      airlineIata,
      airlineName: airlineIata === 'LO' ? 'LOT Polish Airlines' : `${airlineIata} Airlines`,
      dep: 'WAW',
      arr: 'LHR',
      date,
      depHour: 8,
      durationHours: 2.5,
      delayMinutes: 12,
      registration: 'SP-LRA',
    }),
    buildMockResult({
      id: `${number}-b`,
      callsign: `${airlineIata}${digitPart}`,
      number,
      airlineIata,
      airlineName: airlineIata === 'LO' ? 'LOT Polish Airlines' : `${airlineIata} Airlines`,
      dep: 'WAW',
      arr: 'CDG',
      date,
      depHour: 14,
      durationHours: 2.2,
      delayMinutes: 0,
      registration: 'SP-LNB',
    }),
    buildMockResult({
      id: `${number}-c`,
      callsign: `${airlineIata}${digitPart}A`,
      number: `${number}A`,
      airlineIata,
      airlineName: airlineIata === 'LO' ? 'LOT Polish Airlines' : `${airlineIata} Airlines`,
      dep: 'KRK',
      arr: 'FRA',
      date,
      depHour: 18,
      durationHours: 1.8,
      delayMinutes: 25,
      registration: null,
    }),
  ];
}

function mockSearchByRoute(
  date: string,
  departure: BackendAirport | null,
  arrival: BackendAirport | null
): Fr24MockResult[] {
  const dep =
    departure?.iata_code?.toUpperCase() ||
    Object.keys(MOCK_AIRPORTS).find(
      (code) => code === departure?.icao_code?.slice(1)?.toUpperCase()
    ) ||
    'WAW';
  const arr =
    arrival?.iata_code?.toUpperCase() ||
    Object.keys(MOCK_AIRPORTS).find(
      (code) => code === arrival?.icao_code?.slice(1)?.toUpperCase()
    ) ||
    'LHR';

  const knownDep = MOCK_AIRPORTS[dep] ? dep : 'WAW';
  const knownArr = MOCK_AIRPORTS[arr] ? arr : 'LHR';

  return [
    buildMockResult({
      id: `${knownDep}-${knownArr}-1`,
      callsign: 'LOT391',
      number: 'LO391',
      airlineIata: 'LO',
      airlineName: 'LOT Polish Airlines',
      dep: knownDep,
      arr: knownArr,
      date,
      depHour: 7,
      durationHours: 2.4,
      delayMinutes: 5,
      registration: 'SP-LRA',
    }),
    buildMockResult({
      id: `${knownDep}-${knownArr}-2`,
      callsign: 'BAW842',
      number: 'BA842',
      airlineIata: 'BA',
      airlineName: 'British Airways',
      dep: knownDep,
      arr: knownArr,
      date,
      depHour: 12,
      durationHours: 2.6,
      delayMinutes: 0,
      registration: 'G-EUUY',
    }),
    buildMockResult({
      id: `${knownDep}-${knownArr}-3`,
      callsign: 'AFR1845',
      number: 'AF1845',
      airlineIata: 'AF',
      airlineName: 'Air France',
      dep: knownDep,
      arr: knownArr,
      date,
      depHour: 19,
      durationHours: 2.3,
      delayMinutes: 40,
      registration: 'F-HZUA',
    }),
  ];
}

function formatResultSecondary(result: Fr24MockResult): string {
  const sched = result.scheduledDeparture.toLocaleString();
  return `${result.departureIata} → ${result.arrivalIata} · sched ${sched} · ${result.airlineName}`;
}

export default function Fr24ImportDialog({ open, onClose, onSelect }: Fr24ImportDialogProps) {
  const [mode, setMode] = useState(0);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [flightNumber, setFlightNumber] = useState('');
  const [departure, setDeparture] = useState<BackendAirport | null>(null);
  const [arrival, setArrival] = useState<BackendAirport | null>(null);
  const [results, setResults] = useState<Fr24MockResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  const canSearch = useMemo(() => {
    if (!date) return false;
    if (mode === 0) return flightNumber.trim().length > 0;
    return Boolean(departure && arrival);
  }, [arrival, date, departure, flightNumber, mode]);

  const handleSearch = () => {
    setError('');
    if (!canSearch) {
      setError(mode === 0 ? 'Enter a date and flight number' : 'Enter a date and both airports');
      return;
    }

    const next =
      mode === 0
        ? mockSearchByNumber(date, flightNumber)
        : mockSearchByRoute(date, departure, arrival);

    setResults(next);
    setSearched(true);
  };

  const handleClose = () => {
    setResults([]);
    setSearched(false);
    setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>Import from FlightRadar24 (mock)</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Search is mocked for now. Selecting a result fills the add-flight form.
        </Typography>

        <Tabs
          value={mode}
          onChange={(_, next) => {
            setMode(next);
            setResults([]);
            setSearched(false);
            setError('');
          }}
          sx={{ mb: 2 }}
        >
          <Tab label="Date + flight number" />
          <Tab label="Date + airports" />
        </Tabs>

        <TextField
          fullWidth
          type="date"
          label="Date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ mb: 2 }}
        />

        {mode === 0 ? (
          <TextField
            fullWidth
            label="Flight number"
            value={flightNumber}
            onChange={(e) => setFlightNumber(e.target.value)}
            placeholder="e.g. LO391"
            sx={{ mb: 2 }}
          />
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 2 }}>
            <AirportAutocomplete
              label="Departure airport"
              value={departure}
              onChange={setDeparture}
            />
            <AirportAutocomplete
              label="Arrival airport"
              value={arrival}
              onChange={setArrival}
            />
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Button variant="contained" onClick={handleSearch} disabled={!canSearch} fullWidth>
          Search (mock)
        </Button>

        {searched && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" gutterBottom>
              {results.length} result{results.length === 1 ? '' : 's'}
            </Typography>
            <List dense sx={{ maxHeight: 260, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
              {results.map((result) => (
                <ListItemButton
                  key={result.id}
                  onClick={() => {
                    onSelect(result);
                    handleClose();
                  }}
                >
                  <ListItemText
                    primary={`${result.callsign} · ${result.number}`}
                    secondary={formatResultSecondary(result)}
                  />
                </ListItemButton>
              ))}
            </List>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}
