import { useState } from 'react';
import { Box, IconButton, Paper } from '@mui/material';
import { Fullscreen, FullscreenExit } from '@mui/icons-material';
import FlightMap from './FlightMap';
import type { Flight, Airport } from '../../types';

interface FullscreenMapProps {
  flights?: Flight[];
  selectedFlight?: Flight | null;
  selectedAirport?: Airport | null;
}

export default function FullscreenMap({
  flights = [],
  selectedFlight,
  selectedAirport,
}: FullscreenMapProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  if (isFullscreen) {
    return (
      <Box
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 9999,
          backgroundColor: 'background.default',
        }}
      >
        <Box sx={{ position: 'absolute', top: 16, right: 16, zIndex: 10000 }}>
          <IconButton
            onClick={toggleFullscreen}
            color="primary"
            sx={{ backgroundColor: 'background.paper' }}
          >
            <FullscreenExit />
          </IconButton>
        </Box>
        <FlightMap
          flights={flights}
          selectedFlight={selectedFlight}
          selectedAirport={selectedAirport}
          height="100vh"
        />
      </Box>
    );
  }

  return (
    <Paper elevation={3} sx={{ position: 'relative', height: '100%' }}>
      <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1000 }}>
        <IconButton
          onClick={toggleFullscreen}
          color="primary"
          size="small"
          sx={{ backgroundColor: 'background.paper' }}
        >
          <Fullscreen />
        </IconButton>
      </Box>
      <FlightMap
        flights={flights}
        selectedFlight={selectedFlight}
        selectedAirport={selectedAirport}
      />
    </Paper>
  );
}

