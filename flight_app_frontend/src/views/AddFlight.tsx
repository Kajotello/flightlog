import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { Cancel, CloudDownload, UploadFile } from '@mui/icons-material';
import { useFlightStore } from '../store/flightStore';
import {
  fetchAirportByIata,
  fetchPlaneByRegistration,
  searchAirlines,
  type BackendAirline,
  type BackendAirport,
  type BackendPlane,
} from '../utils/api';
import { mapBackendAirportToFrontend } from '../utils/flightMapper';
import type { Flight } from '../types';
import FlightMap from '../components/map/FlightMap';
import Breadcrumbs from '../components/layout/Breadcrumbs';
import AirportAutocomplete from '../components/flight/AirportAutocomplete';
import AirlineAutocomplete from '../components/flight/AirlineAutocomplete';
import RunwaySelect from '../components/flight/RunwaySelect';
import Fr24ImportDialog, {
  type Fr24MockResult,
} from '../components/flight/Fr24ImportDialog';
import {
  buildStraightTrajectory,
  fromDatetimeLocalValue,
  parseTrajectoryFile,
  toDatetimeLocalValue,
  toIsoOrNull,
  type ParsedTrajectory,
} from '../utils/trajectoryParse';

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export default function AddFlight() {
  const navigate = useNavigate();
  const createFlight = useFlightStore((state) => state.createFlight);
  const isLoading = useFlightStore((state) => state.isLoading);

  const [callsign, setCallsign] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [departureAirport, setDepartureAirport] = useState<BackendAirport | null>(null);
  const [arrivalAirport, setArrivalAirport] = useState<BackendAirport | null>(null);
  const [departureRunwayId, setDepartureRunwayId] = useState<number | null>(null);
  const [arrivalRunwayId, setArrivalRunwayId] = useState<number | null>(null);
  const [airline, setAirline] = useState<BackendAirline | null>(null);
  const [registration, setRegistration] = useState('');
  const [plane, setPlane] = useState<BackendPlane | null>(null);
  const [planeError, setPlaneError] = useState('');
  const [planeLoading, setPlaneLoading] = useState(false);

  const [scheduledDeparture, setScheduledDeparture] = useState('');
  const [scheduledArrival, setScheduledArrival] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [timesFromTrajectory, setTimesFromTrajectory] = useState(false);

  const [parsedTrajectory, setParsedTrajectory] = useState<ParsedTrajectory | null>(null);
  const [trajectoryFileName, setTrajectoryFileName] = useState('');
  const [fr24Open, setFr24Open] = useState(false);
  const [previewFlight, setPreviewFlight] = useState<Flight | null>(null);
  const [error, setError] = useState('');

  const updatePreview = useCallback(
    (
      dep: BackendAirport | null,
      arr: BackendAirport | null,
      traj: ParsedTrajectory | null,
      label: string
    ) => {
      if (!dep || !arr) {
        setPreviewFlight(null);
        return;
      }

      const origin = mapBackendAirportToFrontend(dep);
      const destination = mapBackendAirportToFrontend(arr);
      if (!origin.lat || !origin.lng || !destination.lat || !destination.lng) {
        setPreviewFlight(null);
        return;
      }

      let trajectory: [number, number][];
      if (traj?.previewPath?.length) {
        trajectory = traj.previewPath;
      } else {
        trajectory = [];
        const numPoints = 50;
        for (let i = 0; i <= numPoints; i++) {
          const t = i / numPoints;
          trajectory.push([
            origin.lat + (destination.lat - origin.lat) * t,
            origin.lng + (destination.lng - origin.lng) * t,
          ]);
        }
      }

      setPreviewFlight({
        id: 0,
        flightNumber: label || 'PREVIEW',
        originAirport: origin,
        destinationAirport: destination,
        distance: Math.round(haversineMeters(origin, destination)),
        duration: null,
        trajectory,
        countriesFlown: [],
      });
    },
    []
  );

  useEffect(() => {
    updatePreview(
      departureAirport,
      arrivalAirport,
      parsedTrajectory,
      callsign || flightNumber || 'PREVIEW'
    );
  }, [
    arrivalAirport,
    callsign,
    departureAirport,
    flightNumber,
    parsedTrajectory,
    updatePreview,
  ]);

  const handleDepartureChange = (airport: BackendAirport | null) => {
    setDepartureAirport(airport);
    setDepartureRunwayId(null);
  };

  const handleArrivalChange = (airport: BackendAirport | null) => {
    setArrivalAirport(airport);
    setArrivalRunwayId(null);
  };

  const resolvePlane = async () => {
    const reg = registration.trim();
    if (!reg) {
      setPlane(null);
      setPlaneError('');
      return;
    }

    setPlaneLoading(true);
    setPlaneError('');
    try {
      const result = await fetchPlaneByRegistration(reg);
      setPlane(result);
      setRegistration(result.registration);
    } catch (err) {
      setPlane(null);
      setPlaneError(err instanceof Error ? err.message : 'Aircraft not found');
    } finally {
      setPlaneLoading(false);
    }
  };

  const handleTrajectoryUpload = async (file: File | null) => {
    if (!file) return;
    setError('');
    try {
      const parsed = await parseTrajectoryFile(file);
      setParsedTrajectory(parsed);
      setTrajectoryFileName(file.name);
      if (parsed.hasTimestamps && parsed.startTime && parsed.endTime) {
        setStartTime(toDatetimeLocalValue(parsed.startTime));
        setEndTime(toDatetimeLocalValue(parsed.endTime));
        setTimesFromTrajectory(true);
      } else {
        setTimesFromTrajectory(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse trajectory file');
    }
  };

  const clearTrajectory = () => {
    setParsedTrajectory(null);
    setTrajectoryFileName('');
    setTimesFromTrajectory(false);
  };

  const handleFr24Select = async (result: Fr24MockResult) => {
    setError('');
    setCallsign(result.callsign);
    setFlightNumber(result.number);
    setScheduledDeparture(toDatetimeLocalValue(result.scheduledDeparture));
    setScheduledArrival(toDatetimeLocalValue(result.scheduledArrival));
    setStartTime(toDatetimeLocalValue(result.startTime));
    setEndTime(toDatetimeLocalValue(result.endTime));
    setTimesFromTrajectory(true);
    setParsedTrajectory(result.trajectory);
    setTrajectoryFileName('FR24 mock trajectory');

    if (result.registration) {
      setRegistration(result.registration);
      try {
        const resolved = await fetchPlaneByRegistration(result.registration);
        setPlane(resolved);
        setPlaneError('');
      } catch {
        setPlane(null);
        setPlaneError('');
      }
    }

    try {
      const [dep, arr] = await Promise.all([
        fetchAirportByIata(result.departureIata),
        fetchAirportByIata(result.arrivalIata),
      ]);
      setDepartureAirport(dep);
      setArrivalAirport(arr);
      setDepartureRunwayId(null);
      setArrivalRunwayId(null);

      const origin = mapBackendAirportToFrontend(dep);
      const destination = mapBackendAirportToFrontend(arr);
      if (origin.lat && origin.lng && destination.lat && destination.lng) {
        setParsedTrajectory(
          buildStraightTrajectory(origin, destination, result.startTime, result.endTime)
        );
      }
    } catch {
      setError(
        `Imported FR24 mock data, but airports ${result.departureIata}/${result.arrivalIata} were not found in the database. Select them manually.`
      );
    }

    try {
      const airlines = await searchAirlines(result.airlineIata);
      const match =
        airlines.find(
          (a) =>
            a.iata_code?.toUpperCase() === result.airlineIata.toUpperCase() ||
            a.icao_code?.toUpperCase() === result.airlineIata.toUpperCase()
        ) ??
        airlines.find((a) =>
          (a.common_name || a.full_name)
            .toLowerCase()
            .includes(result.airlineName.toLowerCase().split(' ')[0])
        ) ??
        airlines[0] ??
        null;
      setAirline(match);
    } catch {
      // Airline can be selected manually
    }
  };

  const handleConfirm = async () => {
    if (!callsign.trim() || !flightNumber.trim() || !departureAirport || !arrivalAirport || !airline) {
      setError('Please fill in callsign, flight number, airports, and airline');
      return;
    }

    setError('');

    try {
      await createFlight({
        callsign: callsign.trim(),
        number: flightNumber.trim(),
        departure_airport_id: departureAirport.id,
        arrival_airport_id: arrivalAirport.id,
        departure_runway_id: departureRunwayId,
        arrival_runway_id: arrivalRunwayId,
        airline_id: airline.id,
        plane_id: plane?.id ?? null,
        trajectory: parsedTrajectory?.trajectoryString ?? null,
        scheduled_departure: toIsoOrNull(fromDatetimeLocalValue(scheduledDeparture)),
        scheduled_arrival: toIsoOrNull(fromDatetimeLocalValue(scheduledArrival)),
        start_time: toIsoOrNull(fromDatetimeLocalValue(startTime)),
        end_time: toIsoOrNull(fromDatetimeLocalValue(endTime)),
      });

      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create flight');
    }
  };

  const canSubmit =
    Boolean(callsign.trim()) &&
    Boolean(flightNumber.trim()) &&
    Boolean(departureAirport) &&
    Boolean(arrivalAirport) &&
    Boolean(airline) &&
    !isLoading;

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Breadcrumbs />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Typography variant="h4" gutterBottom sx={{ mb: 0 }}>
          Add New Flight
        </Typography>
        <Button
          variant="outlined"
          startIcon={<CloudDownload />}
          onClick={() => setFr24Open(true)}
        >
          Import from FlightRadar24
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mt: 2, mb: 2 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3, mt: 2 }}>
        <Box sx={{ flex: 1 }}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Flight Details
            </Typography>

            <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                fullWidth
                label="Callsign"
                required
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
              />
              <TextField
                fullWidth
                label="Flight number"
                required
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
              />

              <AirportAutocomplete
                label="Departure airport"
                required
                value={departureAirport}
                onChange={handleDepartureChange}
              />
              <RunwaySelect
                label="Departure runway (optional)"
                runways={departureAirport?.runways}
                value={departureRunwayId}
                onChange={setDepartureRunwayId}
              />

              <AirportAutocomplete
                label="Arrival airport"
                required
                value={arrivalAirport}
                onChange={handleArrivalChange}
              />
              <RunwaySelect
                label="Arrival runway (optional)"
                runways={arrivalAirport?.runways}
                value={arrivalRunwayId}
                onChange={setArrivalRunwayId}
              />

              <AirlineAutocomplete
                required
                value={airline}
                onChange={setAirline}
              />

              <TextField
                fullWidth
                label="Aircraft registration (optional)"
                value={registration}
                onChange={(e) => {
                  setRegistration(e.target.value);
                  setPlane(null);
                  setPlaneError('');
                }}
                onBlur={resolvePlane}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void resolvePlane();
                  }
                }}
                InputProps={{
                  endAdornment: planeLoading ? <CircularProgress size={18} /> : null,
                }}
                helperText={
                  plane
                    ? `Matched: ${plane.registration} · ${plane.plane_type?.name ?? 'unknown type'}`
                    : planeError || 'Enter exact registration and press Enter or leave the field'
                }
                error={Boolean(planeError)}
              />

              <Typography variant="subtitle2" sx={{ mt: 1 }}>
                Schedule
              </Typography>
              <TextField
                fullWidth
                type="datetime-local"
                label="Scheduled departure"
                value={scheduledDeparture}
                onChange={(e) => setScheduledDeparture(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                fullWidth
                type="datetime-local"
                label="Scheduled arrival"
                value={scheduledArrival}
                onChange={(e) => setScheduledArrival(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />

              <Typography variant="subtitle2" sx={{ mt: 1 }}>
                Actual times
              </Typography>
              {timesFromTrajectory && (
                <Alert severity="info">
                  Actual times were filled from the trajectory. You can still edit them.
                </Alert>
              )}
              <TextField
                fullWidth
                type="datetime-local"
                label="Actual departure"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setTimesFromTrajectory(false);
                }}
                InputLabelProps={{ shrink: true }}
                helperText={
                  parsedTrajectory
                    ? timesFromTrajectory
                      ? 'Propagated from uploaded/imported trajectory'
                      : 'Trajectory present — times are editable'
                    : 'Select manually when no timed trajectory is provided'
                }
              />
              <TextField
                fullWidth
                type="datetime-local"
                label="Actual arrival"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setTimesFromTrajectory(false);
                }}
                InputLabelProps={{ shrink: true }}
              />

              <Typography variant="subtitle2" sx={{ mt: 1 }}>
                Trajectory
              </Typography>
              <Button
                variant="outlined"
                component="label"
                startIcon={<UploadFile />}
                fullWidth
              >
                Upload trajectory (WKT, CSV, GeoJSON, GPX)
                <input
                  type="file"
                  hidden
                  accept=".wkt,.csv,.geojson,.json,.gpx,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    void handleTrajectoryUpload(file);
                    e.target.value = '';
                  }}
                />
              </Button>
              {trajectoryFileName && (
                <Alert
                  severity="success"
                  action={
                    <Button color="inherit" size="small" onClick={clearTrajectory}>
                      Clear
                    </Button>
                  }
                >
                  {trajectoryFileName}
                  {parsedTrajectory?.hasTimestamps ? ' · includes timestamps' : ' · geometry only'}
                </Alert>
              )}
            </Box>

            <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
              <Button
                variant="contained"
                color="primary"
                onClick={handleConfirm}
                fullWidth
                disabled={!canSubmit}
              >
                {isLoading ? <CircularProgress size={20} /> : 'Create Flight'}
              </Button>
              <Button
                variant="outlined"
                startIcon={<Cancel />}
                onClick={() => navigate('/')}
              >
                Cancel
              </Button>
            </Box>
          </Paper>
        </Box>

        <Box sx={{ flex: 1 }}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Preview
            </Typography>
            {previewFlight ? (
              <Box sx={{ height: '500px', mt: 2 }}>
                <FlightMap
                  selectedFlight={previewFlight}
                  height="500px"
                  showAllFlights={false}
                />
              </Box>
            ) : (
              <Box
                sx={{
                  height: '500px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mt: 2,
                }}
              >
                <Typography variant="body1" color="text.secondary">
                  Select departure and arrival airports to preview the route
                </Typography>
              </Box>
            )}
          </Paper>
        </Box>
      </Box>

      <Fr24ImportDialog
        open={fr24Open}
        onClose={() => setFr24Open(false)}
        onSelect={(result) => {
          void handleFr24Select(result);
        }}
      />
    </Container>
  );
}
