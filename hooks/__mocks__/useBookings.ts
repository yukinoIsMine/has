// Mock for useBookings hook
import { Booking } from '@/types';

export const useBookings = jest.fn(() => ({
  bookings: [] as Booking[],
  loading: false,
  error: null as string | null,
  createBooking: jest.fn(),
  updateBooking: jest.fn(),
  deleteBooking: jest.fn(),
  getBookingById: jest.fn(),
  fetchBookings: jest.fn(),
}));

