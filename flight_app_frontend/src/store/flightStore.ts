import { create } from 'zustand';
import type { Flight, User } from '../types';
import { fetchFlights, createFlight as createFlightAPI, type FlightCreateRequest, fetchAirportById, fetchFlightById } from '../utils/api';
import { mapBackendFlightToFrontendBasic, mapBackendFlightToFrontendDetailed } from '../utils/flightMapper';

interface FlightStore {
  flights: Flight[];
  selectedFlight: Flight | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  addFlight: (flight: Flight) => void;
  removeFlight: (id: string) => void;
  setUser: (user: User | null) => void;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  fetchFlightsFromAPI: () => Promise<void>;
  fetchFlightById: (id: number) => Promise<void>;
  createFlight: (flightData: FlightCreateRequest) => Promise<void>;
  initializeMockData: () => void;
}

export const useFlightStore = create<FlightStore>((set, get) => ({
  flights: [],
  selectedFlight: null,
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  
  addFlight: (flight) => set((state) => ({ 
    flights: [...state.flights, flight] 
  })),
  
  removeFlight: (id) => set((state) => ({ 
    flights: state.flights.filter((f) => f.id !== id) 
  })),
  
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  
  login: async (email, password) => {
    // Mock authentication - in real app, this would call an API
    if (email && password.length >= 6) {
      const user: User = {
        id: '1',
        email,
        name: email.split('@')[0],
      };
      set({ user, isAuthenticated: true });
      // Fetch flights after login
      await get().fetchFlightsFromAPI();
      return true;
    }
    return false;
  },
  
  logout: () => set({ user: null, isAuthenticated: false, flights: [] }),
  
  fetchFlightsFromAPI: async () => {
    set({ isLoading: true, error: null });
    try {
      const backendFlights = await fetchFlights();
      const frontendFlights = backendFlights.map((backendFlight, index) => 
        mapBackendFlightToFrontendBasic(backendFlight, index)
      );
      set({ flights: frontendFlights, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch flights:', error);
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch flights',
        isLoading: false 
      });
      // Fallback to empty array or keep existing flights
    }
  },

  fetchFlightById: async (id: number) => {
    set({ isLoading: true, error: null });
    try {
      const backendFlight = await fetchFlightById(id);
      const frontendFlight = mapBackendFlightToFrontendDetailed(backendFlight, 0);
      console.log(frontendFlight)
      set({ selectedFlight: frontendFlight, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch flights:', error);
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch flights',
        isLoading: false 
      });
      // Fallback to empty array or keep existing flights
    }
  },
  
  createFlight: async (flightData: FlightCreateRequest) => {
    set({ isLoading: true, error: null });
    try {
      await createFlightAPI(flightData);
      // Refresh flights after creating
      await get().fetchFlightsFromAPI();
    } catch (error) {
      console.error('Failed to create flight:', error);
      set({ 
        error: error instanceof Error ? error.message : 'Failed to create flight',
        isLoading: false 
      });
      throw error;
    }
  },
  
  initializeMockData: () => {
    // This is kept for backward compatibility, but now we fetch from API
    get().fetchFlightsFromAPI();
  },
}));

