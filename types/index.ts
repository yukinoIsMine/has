// User Roles
export type UserRole = 'super_admin' | 'manager' | 'reception' | 'staff';

// User Type
export interface User {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  hotelId?: string; // For non-super-admins
  emailVerified?: boolean; // Email verification status
  createdAt: Date;
  updatedAt: Date;
}

// Hotel/Branch Type
export interface Hotel {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  description?: string;
  taxConfig: {
    vat: number; // Percentage
    serviceCharge: number; // Percentage
  };
  createdAt: Date;
  updatedAt: Date;
}

// Room Types
export type RoomStatus = 'clean' | 'dirty' | 'inspect' | 'maintenance' | 'occupied' | 'available';
export type RoomType = 'single' | 'double' | 'suite' | 'deluxe' | 'executive';
export type MaintenanceStatus = 'ok' | 'needs_attention' | 'under_maintenance';

// Room Amenities Types
export type AmenityType = 'towels' | 'bed_linens' | 'toiletries' | 'pillows' | 'blankets';
export type AmenityCondition = 'good' | 'worn' | 'needs_replacement';

export interface RoomAmenity {
  amenityType: AmenityType;
  quantity: number;
  condition: AmenityCondition;
}

// Mini-bar Types
export interface MiniBarItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  lastRestocked?: Date;
}

export interface MiniBarConsumption {
  id: string;
  hotelId: string;
  roomId: string;
  bookingId?: string;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    price: number;
    subtotal: number;
  }[];
  totalAmount: number;
  recordedBy: string;
  createdAt: Date;
}

export interface Room {
  id: string;
  hotelId: string;
  number: string;
  type: RoomType;
  status: RoomStatus;
  price: number;
  hourlyRate: number;
  floor: number;
  maxOccupancy: number;
  description?: string;
  amenities?: RoomAmenity[];
  miniBar?: MiniBarItem[];
  lastInspection?: Date;
  maintenanceStatus: MaintenanceStatus;
  createdAt: Date;
  updatedAt: Date;
}

// Booking Types
export type BookingStatus = 'pending' | 'checked_in' | 'checked_out' | 'cancelled';
export type BookingType = 'nightly' | 'hourly';

export interface GuestDetails {
  name: string;
  email?: string;
  phone?: string;
  idNumber: string;
  address?: string;
  nationality?: string;
}

export interface Booking {
  id: string;
  hotelId: string;
  roomId: string;
  bookingType: BookingType;
  guestDetails: GuestDetails;
  checkIn: Date;
  checkOut: Date;
  status: BookingStatus;
  numberOfGuests: number;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  createdAt: Date;
  updatedAt: Date;
}

// Transaction Types
export type TransactionType = 'room_charge' | 'pos_order' | 'payment' | 'refund';

export interface Transaction {
  id: string;
  bookingId?: string; // Optional for non-room transactions
  hotelId: string;
  type: TransactionType;
  amount: number;
  description: string;
  details?: Record<string, unknown>;
  createdBy: string;
  createdAt: Date;
}

// Inventory/Product Types
export type ProductCategory = 'food' | 'beverage' | 'alcohol' | 'service' | 'other';

export interface Product {
  id: string;
  hotelId: string;
  name: string;
  category: ProductCategory;
  price: number;
  cost: number;
  stock: number;
  description?: string;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Expense Types
export type ExpenseCategory = 'supplies' | 'maintenance' | 'utilities' | 'salary' | 'marketing' | 'other';

export interface Expense {
  id: string;
  hotelId: string;
  category: ExpenseCategory;
  amount: number;
  description: string;
  date: Date;
  createdBy: string;
  createdAt: Date;
  vendor?: string;
  notes?: string;
}

// POS Order Types
export type OrderStatus = 'pending' | 'preparing' | 'completed' | 'cancelled';
export type PaymentMethod = 'cash' | 'card' | 'charge_to_room';

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  hotelId: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  bookingId?: string; // For charge to room
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Housekeeping Types
export type HousekeepingTaskType = 'daily_cleaning' | 'checkout_cleaning' | 'turndown_service';
export type HousekeepingTaskStatus = 'pending' | 'in_progress' | 'completed';

export interface HousekeepingTask {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber: string;
  taskType: HousekeepingTaskType;
  status: HousekeepingTaskStatus;
  assignedTo?: string; // Staff ID
  assignedToName?: string; // Staff name for display
  scheduledDate: Date;
  startedAt?: Date;
  completedAt?: Date;
  completedBy?: string;
  notes?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Maintenance Types
export type MaintenanceIssueType = 'plumbing' | 'electrical' | 'hvac' | 'furniture' | 'appliance' | 'other';
export type MaintenancePriority = 'low' | 'medium' | 'high' | 'urgent';
export type MaintenanceLogStatus = 'reported' | 'in_progress' | 'completed';

export interface MaintenanceLog {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber: string;
  issueType: MaintenanceIssueType;
  priority: MaintenancePriority;
  description: string;
  status: MaintenanceLogStatus;
  reportedBy: string;
  reportedByName?: string;
  assignedTo?: string;
  assignedToName?: string;
  startedAt?: Date;
  completedAt?: Date;
  resolutionNotes?: string;
  estimatedCost?: number;
  actualCost?: number;
  createdAt: Date;
  updatedAt: Date;
}

// Room Inspection Types
export type InspectionStatus = 'pass' | 'fail';

export interface RoomInspection {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber: string;
  inspectorId: string;
  inspectorName: string;
  cleanliness: number; // 1-5 rating
  amenitiesComplete: boolean;
  miniBarStocked: boolean;
  maintenanceNeeded: boolean;
  overallStatus: InspectionStatus;
  notes?: string;
  issues?: string[];
  inspectionDate: Date;
  createdAt: Date;
}
