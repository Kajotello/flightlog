import { AppBar as MuiAppBar, Toolbar, Typography, Button, IconButton, Box } from '@mui/material';
import { Logout, Brightness4, Brightness7 } from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFlightStore } from '../../store/flightStore';

interface AppBarProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export default function AppBar({ darkMode, onToggleDarkMode }: AppBarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useFlightStore((state) => state.logout);
  const user = useFlightStore((state) => state.user);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <MuiAppBar position="static">
      <Toolbar>
        <Typography
          variant="h6"
          component="div"
          sx={{ cursor: 'pointer', mr: 3 }}
          onClick={() => navigate('/')}
        >
          Flight Logbook
        </Typography>
        <Button
          color="inherit"
          onClick={() => navigate('/flights')}
          sx={{ mr: 1, opacity: location.pathname === '/flights' ? 1 : 0.8 }}
        >
          Flights
        </Button>
        {/* <Button
          color="inherit"
          onClick={() => navigate('/airports')}
          sx={{ mr: 1, opacity: location.pathname === '/airports' ? 1 : 0.8 }}
        >
          Airports
        </Button> */}
        <Box sx={{ flexGrow: 1 }} />
        {user && (
          <Typography variant="body2" sx={{ mr: 2 }}>
            {user.name}
          </Typography>
        )}
        <IconButton onClick={onToggleDarkMode} color="inherit">
          {darkMode ? <Brightness7 /> : <Brightness4 />}
        </IconButton>
        <Button color="inherit" onClick={handleLogout} startIcon={<Logout />}>
          Logout
        </Button>
      </Toolbar>
    </MuiAppBar>
  );
}

