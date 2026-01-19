import { Paper, Typography, Box, IconButton, Tooltip } from '@mui/material';
import type { Flight } from '../../types';
import { getFlagEmoji } from '../../utils/flagEmoji';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import * as turf from '@turf/turf';

interface StatisticCardsProps {
  flight: Flight;
}

export default function StatisticCards({ flight }: StatisticCardsProps) {
  const from = turf.point([flight.origin.airport.lng,flight.origin.airport.lat]); // Note: Turf uses [lon, lat]
  const to = turf.point([flight.destination.airport.lng,flight.destination.airport.lat]);
  
  const distance = Math.round(turf.distance(from, to));
  console.log(distance);

  return (
    <>
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
      Basic Flight Data
      </Typography>
      <Box sx={{ mt: 2, flexDirection: 'row', display: 'flex' }}>
        <Box sx={{flexDirection: 'column', display: 'flex', mr: 5}}>
          <Typography variant="body1" color="text.secondary">
            Flight Exact Distance 
          </Typography>
          <Typography variant="h4" color="primary">
            {Math.round(flight.distance / 1000)} km
          </Typography>
        </Box>
        <Box sx={{flexDirection: 'column', display: 'flex'}}>
          <Typography variant="body1" color="text.secondary">
            Flight Orthodrome  Distance  
          </Typography>
          <Typography variant="h4" color="primary">
            {distance} km
          </Typography>
        </Box>
      </Box>
      <Box sx={{ mt: 2, flexDirection: 'row', display: 'flex' }}>
        <Box sx={{flexDirection: 'column', display: 'flex', mr: 5}}>
          <Typography variant="body1" color="text.secondary">
            Flight Time
          </Typography>
          <Typography variant="h4" color="primary">
          {Math.trunc(flight.duration / 3600)} h {Math.trunc((flight.duration % 3600) / 60)} min 
          </Typography>
        </Box>
        <Box sx={{flexDirection: 'column', display: 'flex'}}>
          <Typography variant="body1" color="text.secondary">
            Average Speed
          </Typography>
          <Typography variant="h4" color="primary">
            {Math.round( (flight.distance/1000) / (flight.duration / 3600))} km/h 
          </Typography>
        </Box>
      </Box>
    </Paper>
    <Paper sx={{ p: 3, mt: 5 }}>
      <Box sx={{display: 'flex', flexDirection: 'row'}}>
        <Typography variant="h6" gutterBottom>
        Aircraft Data
        </Typography>
        <Tooltip title={'Learn more about aircraft'} sx={{mt: -0.7, ml: 1}}>
          <IconButton 
            onClick={() => window.open(`https://www.planespotters.net/search?q=${flight.aircraft.registartion}`, "_blank")} 
            color="primary" 
            aria-label="view details"
          >
            <OpenInNewIcon />
          </IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ mt: 2, flexDirection: 'row', display: 'flex' }}>
        <Box sx={{flexDirection: 'column', display: 'flex', mr: 8}}>
          <Typography variant="body1" color="text.secondary">
            Registration
          </Typography>
          <Typography variant="h4" color="primary">
            {flight.aircraft.registartion} {getFlagEmoji(flight.aircraft.registartionCountryISO2)}
          </Typography>
        </Box>
        <Box sx={{flexDirection: 'column', display: 'flex'}}>
          <Typography variant="body1" color="text.secondary">
            Age during flight (years)
          </Typography>
          <Typography variant="h4" color="primary">
            {flight.aircraft.ageDuringFlightInYears}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ mt: 1.5, flexDirection: 'row', display: 'flex' }}>
        <Box sx={{flexDirection: 'column', display: 'flex'}}>
          <Typography variant="body1" color="text.secondary">
            Aircraft Type
          </Typography>
          <Typography variant="h4" color="primary">
            {flight.aircraft.typeName}
          </Typography>
        </Box>
      </Box>
    </Paper>
    </>
  );
}

