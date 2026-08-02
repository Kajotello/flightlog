import { useEffect, useState } from 'react';
import {
  Paper,
  Typography,
  Box,
  IconButton,
  Tooltip,
  CircularProgress,
  Link,
} from '@mui/material';
import type { Flight } from '../../types';
import { getFlagEmoji } from '../../utils/flagEmoji';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { getFlightDistanceKm, getGreatCircleDistanceKm } from '../../utils/flightDistance';
import { fetchAircraftPhoto, type AircraftPhoto } from '../../utils/planespotters';

interface StatisticCardsProps {
  flight: Flight;
}

export default function StatisticCards({ flight }: StatisticCardsProps) {
  const trajectoryKm =
    flight.distance != null && Number.isFinite(flight.distance)
      ? Math.round(flight.distance / 1000)
      : null;
  const orthodromeKm = (() => {
    const km = getGreatCircleDistanceKm(flight);
    return km != null ? Math.round(km) : null;
  })();
  const effectiveKm = getFlightDistanceKm(flight);
  const hasDuration = flight.duration != null && flight.duration > 0;

  const registration = flight.aircraft?.registartion ?? null;
  const [photo, setPhoto] = useState<AircraftPhoto | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  useEffect(() => {
    if (!registration) {
      setPhoto(null);
      setPhotoLoading(false);
      return;
    }

    let cancelled = false;
    setPhotoLoading(true);
    setPhoto(null);

    void fetchAircraftPhoto(registration).then((result) => {
      if (!cancelled) {
        setPhoto(result);
        setPhotoLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [registration]);

  return (
    <>
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>
          Basic Flight Data
        </Typography>
        <Box sx={{ mt: 2, flexDirection: 'row', display: 'flex' }}>
          <Box sx={{ flexDirection: 'column', display: 'flex', mr: 5 }}>
            <Typography variant="body1" color="text.secondary">
              Flight Exact Distance
            </Typography>
            <Typography variant="h4" color="primary">
              {trajectoryKm != null
                ? `${trajectoryKm} km`
                : orthodromeKm != null
                  ? `${orthodromeKm} km`
                  : 'N/A'}
            </Typography>
          </Box>
          <Box sx={{ flexDirection: 'column', display: 'flex' }}>
            <Typography variant="body1" color="text.secondary">
              Flight Orthodrome Distance
            </Typography>
            <Typography variant="h4" color="primary">
              {orthodromeKm != null ? `${orthodromeKm} km` : 'N/A'}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ mt: 2, flexDirection: 'row', display: 'flex' }}>
          <Box sx={{ flexDirection: 'column', display: 'flex', mr: 5 }}>
            <Typography variant="body1" color="text.secondary">
              Flight Time
            </Typography>
            <Typography variant="h4" color="primary">
              {hasDuration
                ? `${Math.trunc((flight.duration || 0) / 3600)} h ${Math.trunc(((flight.duration || 0) % 3600) / 60)} min`
                : 'N/A'}
            </Typography>
          </Box>
          <Box sx={{ flexDirection: 'column', display: 'flex' }}>
            <Typography variant="body1" color="text.secondary">
              Average Speed
            </Typography>
            <Typography variant="h4" color="primary">
              {effectiveKm != null && hasDuration
                ? `${Math.round(effectiveKm / ((flight.duration || 1) / 3600))} km/h`
                : 'N/A'}
            </Typography>
          </Box>
        </Box>
      </Paper>

      <Paper sx={{ p: 3, mt: 5 }}>
        <Box sx={{ display: 'flex', flexDirection: 'row' }}>
          <Typography variant="h6" gutterBottom>
            Aircraft Data
          </Typography>
          {flight.aircraft && (
            <Tooltip title="Learn more about aircraft" sx={{ mt: -0.7, ml: 1 }}>
              <IconButton
                onClick={() =>
                  window.open(
                    `https://www.planespotters.net/search?q=${flight.aircraft!.registartion}`,
                    '_blank'
                  )
                }
                color="primary"
                aria-label="view details"
              >
                <OpenInNewIcon />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {flight.aircraft ? (
          <>
            {photoLoading && (
              <Box sx={{ display: 'flex', justifyContent: 'center', my: 2 }}>
                <CircularProgress size={28} />
              </Box>
            )}

            {!photoLoading && photo && (
              <Box sx={{ mt: 1, mb: 2 }}>
                <Link href={photo.link} underline="none">
                  <Box
                    component="img"
                    src={photo.thumbnailUrl}
                    alt={`${flight.aircraft.registartion} aircraft`}
                    sx={{
                      maxWidth: '100%',
                      height: 'auto',
                      display: 'block',
                      borderRadius: 1,
                    }}
                  />
                </Link>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                  Photo: {photo.photographer} · via Planespotters.net
                </Typography>
              </Box>
            )}

            <Box sx={{ mt: 2, flexDirection: 'row', display: 'flex' }}>
              <Box sx={{ flexDirection: 'column', display: 'flex', mr: 8 }}>
                <Typography variant="body1" color="text.secondary">
                  Registration
                </Typography>
                <Typography variant="h4" color="primary">
                  {flight.aircraft.registartion}{' '}
                  {getFlagEmoji(flight.aircraft.registartionCountryISO2)}
                </Typography>
              </Box>
              <Box sx={{ flexDirection: 'column', display: 'flex' }}>
                <Typography variant="body1" color="text.secondary">
                  Age during flight (years)
                </Typography>
                <Typography variant="h4" color="primary">
                  {flight.aircraft.ageDuringFlightInYears}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ mt: 1.5, flexDirection: 'row', display: 'flex' }}>
              <Box sx={{ flexDirection: 'column', display: 'flex' }}>
                <Typography variant="body1" color="text.secondary">
                  Aircraft Type
                </Typography>
                <Typography variant="h4" color="primary">
                  {flight.aircraft.typeName}
                </Typography>
              </Box>
            </Box>
          </>
        ) : (
          <Typography variant="body1" color="text.secondary" sx={{ mt: 2 }}>
            Aircraft not specified
          </Typography>
        )}
      </Paper>
    </>
  );
}
