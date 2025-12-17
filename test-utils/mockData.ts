// Reusable mock data for tests
import { User, Hotel, Room, Booking, CustomRole } from '@/types';

export const mockUser: User = {
  uid: 'test-uid-1',
  email: 'test@example.com',
  name: 'Test User',
  role: null,
  customRoleId: null,
  hotelId: null,
  emailVerified: true,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

export const mockSuperAdmin: User = {
  ...mockUser,
  role: 'super_admin',
  name: 'Super Admin',
};

export const mockHotel: Hotel = {
  id: 'hotel-1',
  name: 'Test Hotel',
  address: '123 Test Street',
  phone: '+1234567890',
  email: 'hotel@example.com',
  taxConfig: {
    vat: 10,
    serviceCharge: 10,
  },
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

export const mockRoom: Room = {
  id: 'room-1',
  hotelId: 'hotel-1',
  number: '101',
  type: 'single',
  status: 'available',
  price: 100,
  hourlyRate: 20,
  floor: 1,
  maxOccupancy: 2,
  description: 'Test room',
  amenities: [],
  miniBar: [],
  maintenanceStatus: 'ok',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

export const mockBooking: Booking = {
  id: 'booking-1',
  hotelId: 'hotel-1',
  roomId: 'room-1',
  bookingType: 'nightly',
  guestDetails: {
    name: 'John Doe',
    email: 'john@example.com',
    phone: '+1234567890',
    idNumber: 'ID123456',
  },
  checkIn: new Date('2024-01-15'),
  checkOut: new Date('2024-01-17'),
  status: 'pending',
  numberOfGuests: 2,
  totalAmount: 200,
  paidAmount: 0,
  balance: 200,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

export const mockCustomRole: CustomRole = {
  id: 'role-1',
  name: 'Manager',
  createdBy: 'test-user-id',
  permissions: {
    dashboard: true,
    rooms: { access: true, roomService: true },
    booking: { access: true, bookings: true, events: true },
    guests: { access: true, guests: true, concierge: true },
    pos: { access: true, pointOfSale: true, orders: true },
    inventory: { access: true, inventory: true, procurement: { access: true, stockAlerts: true, purchaseRequisitions: true, quotations: true, purchaseOrders: true, goodsReceipts: true } },
    facilities: { access: true, fitness: true, pool: true, restaurant: true, spa: true, laundry: true, parking: true },
    finance: { access: true, expenses: true, reports: true, unexpectedIncome: true },
    staff: true,
    settings: true,
  },
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

