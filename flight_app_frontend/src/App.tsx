import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline, Box } from '@mui/material';
import { theme, darkTheme } from './theme/theme';
import { useFlightStore } from './store/flightStore';
import AppBar from './components/layout/AppBar';
import ProtectedRoute from './components/layout/ProtectedRoute';
import Login from './components/auth/Login';
import Register from './components/auth/Register';
import Dashboard from './views/Dashboard';
import AddFlight from './views/AddFlight';
import FlightDetail from './views/FlightDetail';
import AirportDetail from './views/AirportDetail';
import FlightsList from './views/FlightsList';
import AirportsList from './views/AirportsList';

function App() {
  const [darkMode, setDarkMode] = useState(false);
  const isAuthenticated = useFlightStore((state) => state.isAuthenticated);
  const initializeMockData = useFlightStore((state) => state.initializeMockData);

  useEffect(() => {
    // Initialize mock data on app load
    initializeMockData();
  }, [initializeMockData]);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
  };

  return (
    <ThemeProvider theme={darkMode ? darkTheme : theme}>
      <CssBaseline />
      <BrowserRouter>
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          {isAuthenticated && <AppBar darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />}
          <Routes>
            <Route path="/login" element={!isAuthenticated ? <Login /> : <Navigate to="/" replace />} />
            <Route path="/register" element={!isAuthenticated ? <Register /> : <Navigate to="/" replace />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/add-flight"
              element={
                <ProtectedRoute>
                  <AddFlight />
                </ProtectedRoute>
              }
            />
            <Route
              path="/flight/:id"
              element={
                <ProtectedRoute>
                  <FlightDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/airport/:code"
              element={
                <ProtectedRoute>
                  <AirportDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/flights"
              element={
                <ProtectedRoute>
                  <FlightsList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/airports"
              element={
                <ProtectedRoute>
                  <AirportsList />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Box>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
