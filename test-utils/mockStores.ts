// Mock utilities for Zustand stores
import { User, Hotel } from '@/types';

// Mock auth store
export const createMockAuthStore = (overrides = {}) => ({
  user: null as User | null,
  loading: false,
  setUser: jest.fn(),
  setLoading: jest.fn(),
  logout: jest.fn(),
  ...overrides,
});

// Mock hotel store
export const createMockHotelStore = (overrides = {}) => ({
  selectedHotel: null as Hotel | null,
  hotels: [] as Hotel[],
  setSelectedHotel: jest.fn(),
  setHotels: jest.fn(),
  clearHotel: jest.fn(),
  ...overrides,
});

// Mock cart store
export const createMockCartStore = (overrides = {}) => ({
  items: [],
  addItem: jest.fn(),
  removeItem: jest.fn(),
  clearCart: jest.fn(),
  getTotal: jest.fn(() => 0),
  ...overrides,
});

