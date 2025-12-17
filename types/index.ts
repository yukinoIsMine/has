// User Roles - Only super_admin is a system role, all others use custom roles
export type UserRole = 'super_admin';

// RBAC Types
export interface RolePermissions {
  dashboard: boolean;
  rooms: {
    access: boolean;
    roomService: boolean;
  };
  booking: {
    access: boolean;
    bookings: boolean;
    events: boolean;
  };
  guests: {
    access: boolean;
    guests: boolean;
    concierge: boolean;
  };
  pos: {
    access: boolean;
    pointOfSale: boolean;
    orders: boolean;
  };
  inventory: {
    access: boolean;
    inventory: boolean;
    procurement: {
      access: boolean;
      stockAlerts: boolean;
      purchaseRequisitions: boolean;
      quotations: boolean;
      purchaseOrders: boolean;
      goodsReceipts: boolean;
    };
  };
  facilities: {
    access: boolean;
    fitness: boolean;
    pool: boolean;
    restaurant: boolean;
    spa: boolean;
    laundry: boolean;
    parking: boolean;
  };
  finance: {
    access: boolean;
    expenses: boolean;
    reports: boolean;
    unexpectedIncome: boolean;
  };
  staff: boolean;
  settings: boolean;
}

export interface CustomRole {
  id: string;
  name: string;
  description?: string;
  permissions: RolePermissions;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// User Type
export interface User {
  uid: string;
  email: string;
  name: string;
  role: UserRole | null; // Only 'super_admin' or null (for custom role users)
  customRoleId?: string | null; // Reference to custom role (required for non-super-admin users)
  hotelId?: string | null; // For non-super-admins
  emailVerified?: boolean; // Email verification status
  createdAt: Date;
  updatedAt: Date;
}

// Authorized Email Type (for email whitelisting)
export interface AuthorizedEmail {
  id: string;
  email: string;
  addedBy: string; // User ID of super admin who added it
  addedByName?: string;
  createdAt: Date;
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
export type AmenityType = string; // Changed to string to support custom amenity names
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
  lowStockThreshold?: number; // Threshold for automated stock alerts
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

// Unexpected Income Types
export interface UnexpectedIncome {
  id: string;
  hotelId: string;
  description: string;
  amount: number;
  date: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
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

// Procurement Types
export type ProcurementStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'in_progress' | 'completed' | 'cancelled';
export type StockAlertType = 'automated' | 'manual';
export type StockAlertStatus = 'active' | 'acknowledged' | 'resolved';
export type QualityInspectionStatus = 'pending' | 'approved' | 'rejected';
export type PaymentStatus = 'pending' | 'approved' | 'paid' | 'cancelled';
export type ProcurementPaymentMethod = 'cash' | 'cash_on_delivery' | 'credit_7_days' | 'credit_15_days' | 'credit_30_days' | 'other';

// Stock Alert
export interface StockAlert {
  id: string;
  hotelId: string;
  productId: string;
  productName: string;
  currentStock: number;
  threshold: number;
  alertType: StockAlertType;
  status: StockAlertStatus;
  notes?: string;
  createdBy: string;
  createdByName?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Purchase Requisition Item
export interface PurchaseRequisitionItem {
  productId: string;
  productName: string;
  quantity: number;
  unit: string;
  lastOrderPrice?: number;
  estimatedCost?: number;
  justification: string;
}

// Purchase Requisition (PR)
export interface PurchaseRequisition {
  id: string;
  hotelId: string;
  prNumber: string; // Auto-generated: PR-{hotelId}-{year}-{sequence}
  items: PurchaseRequisitionItem[];
  departmentHead: string; // User ID
  departmentHeadName?: string;
  justification: string;
  totalEstimatedCost: number;
  status: ProcurementStatus;
  approvedBy?: string; // FC/GM user ID
  approvedByName?: string;
  approvedAt?: Date;
  rejectedBy?: string;
  rejectedReason?: string;
  rejectedAt?: Date;
  createdBy: string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Vendor Information (for quotation)
export interface VendorInfo {
  name: string;
  nameMyanmar?: string; // Myanmar language name
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  addressMyanmar?: string;
  notes?: string;
}

// Vendor Quotation Item
export interface VendorQuotationItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
}

// Vendor Quotation
export interface VendorQuotation {
  id: string;
  hotelId: string;
  quotationRequestId: string;
  vendor: VendorInfo;
  items: VendorQuotationItem[];
  subtotal: number;
  tax?: number;
  total: number;
  paymentTerms: ProcurementPaymentMethod;
  deliveryTerms?: string;
  deliveryDate?: Date;
  validityDate?: Date;
  notes?: string;
  negotiationNotes?: string;
  isSelected: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Quotation Request (QR)
export interface QuotationRequest {
  id: string;
  hotelId: string;
  qrNumber: string; // Auto-generated: QR-{hotelId}-{year}-{sequence}
  purchaseRequisitionId: string;
  items: PurchaseRequisitionItem[];
  status: ProcurementStatus;
  vendorQuotes: string[]; // Array of vendorQuotation IDs
  selectedQuoteId?: string;
  minimumQuotesRequired: number; // Usually 2-3
  createdBy: string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Purchase Order Item
export interface PurchaseOrderItem {
  productId: string;
  productName: string;
  productNameMyanmar?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
}

// Purchase Order (PO)
export interface PurchaseOrder {
  id: string;
  hotelId: string;
  poNumber: string; // Auto-generated: PO-{hotelId}-{year}-{sequence}
  quotationRequestId: string;
  selectedQuotationId: string;
  purchaseRequisitionId: string;
  items: PurchaseOrderItem[];
  vendor: VendorInfo;
  subtotal: number;
  tax?: number;
  total: number;
  paymentMethod: ProcurementPaymentMethod;
  paymentTerms: string; // Detailed payment terms
  deliveryDate?: Date;
  deliveryAddress?: string;
  deliveryAddressMyanmar?: string;
  notes?: string;
  notesMyanmar?: string; // Myanmar language notes
  status: ProcurementStatus;
  approvedBy?: string; // Purchasing Manager, FC, or GM
  approvedByName?: string;
  approvedAt?: Date;
  signedBy?: string; // Digital signature user ID
  signedAt?: Date;
  createdBy: string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Delivery Note Item
export interface DeliveryNoteItem {
  productId: string;
  productName: string;
  orderedQuantity: number;
  deliveredQuantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
}

// Goods Receipt Note (GRN)
export interface GoodsReceiptNote {
  id: string;
  hotelId: string;
  grnNumber: string; // Auto-generated: GRN-{hotelId}-{year}-{sequence}
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  vendor: VendorInfo;
  deliveryNoteNumber?: string;
  items: DeliveryNoteItem[];
  totalAmount: number;
  qualityInspectionStatus: QualityInspectionStatus;
  qualityInspectedBy?: string; // Department head (e.g., Chef) for perishables
  qualityInspectedByName?: string;
  qualityInspectionNotes?: string;
  qualityInspectionDate?: Date;
  receivingClerk: string; // User ID
  receivingClerkName?: string;
  receivingDate: Date;
  threeWayMatchStatus: 'pending' | 'matched' | 'mismatched';
  threeWayMatchNotes?: string;
  stockUpdated: boolean; // Whether inventory has been updated
  averageUnitCostUpdated: boolean; // Whether average cost has been recalculated
  status: ProcurementStatus;
  notes?: string;
  createdBy: string;
  createdByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Vendor Invoice (for 3-way matching)
export interface VendorInvoice {
  id: string;
  hotelId: string;
  invoiceNumber: string;
  vendor: VendorInfo;
  goodsReceiptNoteId: string;
  purchaseOrderId: string;
  items: DeliveryNoteItem[];
  subtotal: number;
  tax?: number;
  total: number;
  invoiceDate: Date;
  dueDate?: Date;
  paymentStatus: PaymentStatus;
  paymentMethod?: ProcurementPaymentMethod;
  paidAt?: Date;
  paidBy?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Three-Way Match Document
export interface ThreeWayMatch {
  id: string;
  hotelId: string;
  goodsReceiptNoteId: string;
  purchaseOrderId: string;
  vendorInvoiceId?: string;
  status: 'pending' | 'matched' | 'mismatched' | 'approved';
  matchDetails: {
    grnTotal: number;
    poTotal: number;
    invoiceTotal?: number;
    itemsMatch: boolean;
    quantitiesMatch: boolean;
    pricesMatch: boolean;
    discrepancies?: string[];
  };
  approvedBy?: string; // Accounts Payable / FC
  approvedByName?: string;
  approvedAt?: Date;
  paymentApproved: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// HOTEL SERVICES TYPES
// ============================================

// Fitness Center / Gym Types
export type FitnessEquipmentStatus = 'available' | 'in_use' | 'maintenance' | 'out_of_order';
export type FitnessAccessType = 'member' | 'pay_per_day';

export interface FitnessEquipment {
  id: string;
  hotelId: string;
  name: string;
  category: 'cardio' | 'strength' | 'flexibility' | 'functional';
  brand?: string;
  model?: string;
  status: FitnessEquipmentStatus;
  lastMaintenance?: Date;
  nextMaintenance?: Date;
  location?: string; // e.g., "Main Floor", "Upper Level"
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FitnessMember {
  id: string;
  hotelId: string;
  memberName: string;
  email?: string;
  phone?: string;
  membershipStartDate: Date;
  membershipEndDate: Date;
  membershipPrice: number; // Price paid for membership
  paymentMethod: PaymentMethod; // 'cash' | 'card'
  isActive: boolean;
  notes?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FitnessAccess {
  id: string;
  hotelId: string;
  bookingId?: string; // Link to guest booking
  memberId?: string; // Reference to FitnessMember if access type is membership
  guestName: string;
  guestRoomNumber?: string;
  accessType: FitnessAccessType;
  checkInTime: Date;
  checkOutTime?: Date;
  equipmentUsed?: string[]; // Equipment IDs
  price?: number; // Price for pay-per-day access
  paymentMethod?: PaymentMethod; // 'cash' | 'card' (no charge_to_room)
  paid?: boolean; // Payment status
  recordedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Swimming Pool Types
export type PoolStatus = 'open' | 'closed' | 'maintenance' | 'emergency';
export type PoolMaintenanceType = 'cleaning' | 'chemical_treatment' | 'equipment_check' | 'safety_inspection';

export interface Pool {
  id: string;
  hotelId: string;
  name: string; // e.g., "Main Pool", "Infinity Pool", "Children's Pool"
  location: string;
  capacity: number; // Max number of guests
  currentOccupancy: number;
  status: PoolStatus;
  temperature?: number; // Water temperature
  operatingHours: {
    open: string; // "06:00"
    close: string; // "22:00"
  };
  lifeguardRequired: boolean;
  pricePerPerson?: number; // Price per person for non-booking guests (free if has booking)
  createdAt: Date;
  updatedAt: Date;
}

export interface PoolAccess {
  id: string;
  hotelId: string;
  poolId: string;
  bookingId?: string;
  guestName: string;
  guestRoomNumber?: string;
  numberOfGuests: number;
  checkInTime: Date;
  checkOutTime?: Date;
  lifeguardOnDuty?: string; // Staff ID
  recordedBy: string;
  price?: number; // Total price (numberOfGuests * pool.pricePerPerson, or 0 if has booking)
  paymentMethod?: PaymentMethod; // 'cash' | 'card' | 'charge_to_room'
  paid?: boolean; // Whether payment has been processed
  createdAt: Date;
  updatedAt: Date;
}

export interface PoolMaintenance {
  id: string;
  hotelId: string;
  poolId: string;
  maintenanceType: PoolMaintenanceType;
  performedBy: string;
  performedByName?: string;
  chlorineLevel?: number;
  pHLevel?: number;
  waterTemperature?: number;
  notes?: string;
  maintenanceDate: Date;
  createdAt: Date;
}

// Spa & Wellness Types
export type SpaTreatmentCategory = 'massage' | 'facial' | 'body_treatment' | 'nail_care' | 'hair_service' | 'wellness' | 'package';
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

export interface SpaTreatment {
  id: string;
  hotelId: string;
  name: string;
  category: SpaTreatmentCategory;
  description?: string;
  duration: number; // minutes
  price: number;
  isPackage: boolean;
  packageTreatments?: string[]; // Treatment IDs included in package
  imageUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpaAppointment {
  id: string;
  hotelId: string;
  bookingId?: string;
  guestName: string;
  guestRoomNumber?: string;
  guestPhone?: string;
  treatmentId: string;
  treatmentName: string;
  therapistId?: string;
  therapistName?: string;
  appointmentDate: Date;
  startTime: Date;
  endTime: Date;
  status: AppointmentStatus;
  price: number;
  specialRequests?: string;
  medicalNotes?: string; // Allergies, injuries, etc.
  paymentMethod: PaymentMethod;
  paid: boolean;
  completedAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Restaurant Reservations Types
export type TableStatus = 'available' | 'reserved' | 'occupied' | 'out_of_service';
export type ReservationStatus = 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';

export interface RestaurantTable {
  id: string;
  hotelId: string;
  tableNumber: string;
  capacity: number; // Number of seats
  location?: string; // e.g., "Window", "Patio", "Main Dining"
  status: TableStatus;
  currentReservationId?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RestaurantReservation {
  id: string;
  hotelId: string;
  bookingId?: string; // Link to guest room booking
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  guestRoomNumber?: string;
  numberOfGuests: number;
  reservationDate: Date;
  reservationTime: Date;
  tableId?: string;
  tableNumber?: string;
  status: ReservationStatus;
  specialRequests?: string; // Dietary restrictions, occasion, etc.
  confirmed: boolean;
  confirmedBy?: string;
  confirmedAt?: Date;
  seatedAt?: Date;
  completedAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Restaurant Menu Types
export type RestaurantMenuItemCategory = 'appetizer' | 'main' | 'dessert' | 'beverage' | 'salad' | 'soup' | 'side';

export interface RestaurantMenuItem {
  id: string;
  hotelId: string;
  name: string;
  category: RestaurantMenuItemCategory;
  description?: string;
  price: number;
  available: boolean;
  preparationTime?: number; // minutes
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Restaurant Order Types
export type RestaurantOrderStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'completed' | 'cancelled';

export interface RestaurantOrder {
  id: string;
  hotelId: string;
  tableId: string;
  tableNumber: string;
  reservationId?: string; // Optional link to reservation
  items: {
    menuItemId: string;
    name: string;
    quantity: number;
    price: number;
    subtotal: number;
    specialInstructions?: string;
  }[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  total: number;
  status: RestaurantOrderStatus;
  specialInstructions?: string;
  orderedAt: Date;
  preparedAt?: Date;
  servedAt?: Date;
  completedAt?: Date;
  paymentMethod: 'cash' | 'card';
  paid: boolean;
  paidAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Room Service Types
export type RoomServiceOrderStatus = 'pending' | 'confirmed' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';

export interface RoomServiceMenuItem {
  id: string;
  hotelId: string;
  name: string;
  category: 'breakfast' | 'lunch' | 'dinner' | 'beverage' | 'snack' | 'dessert';
  description?: string;
  price: number;
  available: boolean;
  preparationTime?: number; // minutes
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoomServiceOrder {
  id: string;
  hotelId: string;
  bookingId: string;
  roomId: string;
  roomNumber: string;
  guestName: string;
  items: {
    menuItemId: string;
    name: string;
    quantity: number;
    price: number;
    subtotal: number;
    specialInstructions?: string;
  }[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  deliveryFee?: number;
  total: number;
  status: RoomServiceOrderStatus;
  specialInstructions?: string;
  orderedAt: Date;
  estimatedDelivery?: Date;
  deliveredAt?: Date;
  deliveredBy?: string; // Staff ID
  paymentMethod: PaymentMethod;
  paid: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Laundry & Dry Cleaning Types
export type LaundryServiceType = 'wash_fold' | 'dry_clean' | 'pressing' | 'express';
export type LaundryItemType = 'shirt' | 'pants' | 'dress' | 'suit' | 'jacket' | 'underwear' | 'towel' | 'bedding' | 'other';
export type LaundryStatus = 'requested' | 'picked_up' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';

export interface LaundryService {
  id: string;
  hotelId: string;
  bookingId: string;
  roomId: string;
  roomNumber: string;
  guestName: string;
  serviceType: LaundryServiceType;
  items: {
    itemType: LaundryItemType;
    quantity: number;
    description?: string;
    price: number;
  }[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  total: number;
  status: LaundryStatus;
  specialInstructions?: string;
  requestedAt: Date;
  pickupTime?: Date;
  pickedUpBy?: string; // Staff ID
  estimatedReady?: Date;
  readyAt?: Date;
  deliveredAt?: Date;
  deliveredBy?: string; // Staff ID
  paymentMethod: PaymentMethod;
  paid: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Concierge Services Types
export type ConciergeRequestCategory = 'transportation' | 'tickets' | 'restaurant' | 'entertainment' | 'shopping' | 'tour' | 'other';
export type ConciergeRequestStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export interface ConciergeRequest {
  id: string;
  hotelId: string;
  bookingId?: string;
  roomId?: string;
  roomNumber?: string;
  guestName: string;
  guestPhone?: string;
  category: ConciergeRequestCategory;
  request: string; // Description of request
  status: ConciergeRequestStatus;
  assignedTo?: string; // Staff ID
  assignedToName?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  estimatedCost?: number;
  actualCost?: number;
  total?: number; // Total amount charged (uses actualCost if not specified)
  paymentMethod?: PaymentMethod;
  paid?: boolean;
  notes?: string;
  completedAt?: Date;
  completedBy?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Event & Meeting Rooms Types
export type VenueType = 'meeting_room' | 'conference_hall' | 'ballroom' | 'outdoor' | 'rooftop' | 'restaurant_private';
export type EventStatus = 'inquiry' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';

export interface Venue {
  id: string;
  hotelId: string;
  name: string;
  type: VenueType;
  capacity: number; // Max attendees
  location: string;
  amenities: string[]; // e.g., ["Projector", "WiFi", "Catering Kitchen"]
  hourlyRate?: number;
  dailyRate?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventBooking {
  id: string;
  hotelId: string;
  venueId: string;
  venueName: string;
  eventName: string;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  eventDate: Date;
  startTime: Date;
  endTime: Date;
  numberOfAttendees: number;
  setupType?: string; // e.g., "Theater", "Classroom", "Banquet"
  equipmentNeeded?: string[]; // Equipment IDs or descriptions
  cateringRequired: boolean;
  cateringDetails?: string;
  specialRequirements?: string;
  status: EventStatus;
  totalCost: number;
  depositPaid?: number;
  balance?: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// Parking Management Types
export type ParkingType = 'valet' | 'self_park';
export type ParkingStatus = 'available' | 'occupied' | 'reserved' | 'maintenance';

export interface ParkingSpace {
  id: string;
  hotelId: string;
  spaceNumber: string;
  type: ParkingType;
  location?: string; // e.g., "Level 1", "Outdoor", "Covered"
  status: ParkingStatus;
  currentVehicleId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ParkingRecord {
  id: string;
  hotelId: string;
  bookingId?: string;
  roomNumber?: string;
  guestName: string;
  vehicleMake?: string;
  vehicleModel?: string;
  licensePlate: string;
  parkingType: ParkingType;
  spaceId?: string;
  spaceNumber?: string;
  entryTime: Date;
  exitTime?: Date;
  hourlyRate?: number;
  dailyRate?: number;
  totalFee: number;
  paid: boolean;
  paymentMethod?: PaymentMethod;
  valetStaffId?: string; // For valet service
  notes?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

