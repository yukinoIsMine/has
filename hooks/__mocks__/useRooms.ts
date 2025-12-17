// Mock for useRooms hook
import { Room } from '@/types';

export const useRooms = jest.fn(() => ({
  rooms: [] as Room[],
  loading: false,
  error: null as string | null,
  createRoom: jest.fn(),
  updateRoom: jest.fn(),
  deleteRoom: jest.fn(),
  getRoomById: jest.fn(),
  fetchRooms: jest.fn(),
}));

