'use client';

import { useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  DollarSign, 
  Users, 
  Home,
  TrendingUp,
  Calendar,
  ShoppingCart,
  Package,
  ArrowRight
} from 'lucide-react';
import { useRooms } from '@/hooks/useRooms';
import { useBookings } from '@/hooks/useBookings';
import { useOrders } from '@/hooks/useOrders';
import { useRoomServiceOrders } from '@/hooks/useRoomServiceOrders';
import { useEventBookings } from '@/hooks/useEventBookings';
import { useExpenses } from '@/hooks/useExpenses';
import { useMiniBarConsumption } from '@/hooks/useMiniBarConsumption';
import { useConciergeRequests } from '@/hooks/useConciergeRequests';
import { useLaundryServices } from '@/hooks/useLaundryServices';
import { useSpaAppointments } from '@/hooks/useSpaAppointments';
import { useRestaurantOrders } from '@/hooks/useRestaurantOrders';
import { usePoolAccess } from '@/hooks/usePoolAccess';
import { useFitnessAccess } from '@/hooks/useFitnessAccess';
import { useFitnessMembers } from '@/hooks/useFitnessMembers';
import { useUnexpectedIncome } from '@/hooks/useUnexpectedIncome';
import { formatCurrency } from '@/lib/utils';
import { Order } from '@/types';
import Link from 'next/link';

export default function DashboardPage() {
  const { rooms } = useRooms();
  const { bookings } = useBookings();
  const { orders } = useOrders();
  const { orders: roomServiceOrders } = useRoomServiceOrders();
  const { bookings: eventBookings } = useEventBookings();
  const { expenses } = useExpenses();
  const { consumptions } = useMiniBarConsumption();
  const { requests: conciergeRequests } = useConciergeRequests();
  const { services: laundryServices } = useLaundryServices();
  const { appointments: spaAppointments } = useSpaAppointments();
  const { orders: restaurantOrders } = useRestaurantOrders();
  const { accessRecords: poolAccessRecords } = usePoolAccess();
  const { accessRecords: fitnessAccessRecords } = useFitnessAccess();
  const { members: fitnessMembers } = useFitnessMembers();
  const { unexpectedIncome } = useUnexpectedIncome();

  // Calculate real-time statistics
  const stats = useMemo(() => {
    // Create booking lookup map for efficient status checking
    const bookingMap = new Map(bookings.map(b => [b.id, b]));

    // Room revenue: Only count checked_out bookings (revenue recognized at checkout)
    const roomRevenue = bookings
      .filter(b => b.status === 'checked_out')
      .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);

    // F&B revenue: 
    // - Orders WITH bookingId: Only count if booking is checked_out
    // - Orders WITHOUT bookingId: Count immediately (separate charges)
    // Handle both old (totalAmount) and new (total) field names for backwards compatibility
    const fbRevenue = orders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => {
        const orderTotal = Number(o.total || (o as Order & { totalAmount?: number }).totalAmount) || 0;
        
        // If order is charged to a booking, only count if booking is checked_out
        if (o.bookingId) {
          const booking = bookingMap.get(o.bookingId);
          if (booking && booking.status === 'checked_out') {
            return sum + orderTotal;
          }
          // If booking not found or not checked_out, don't count
          return sum;
        }
        
        // Separate charge (no bookingId) - count immediately
        return sum + orderTotal;
      }, 0);

    // Room service revenue:
    // - Orders WITH bookingId and paymentMethod === 'charge_to_room': DON'T count (already included in booking.totalAmount which is counted in room revenue)
    // - Orders WITH paymentMethod === 'cash' or 'card': Count immediately if status === 'delivered'
    // - Orders WITHOUT bookingId: Count immediately if status === 'delivered'
    const roomServiceRevenue = roomServiceOrders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => {
        const orderTotal = Number(o.total) || 0;
        
        // If order is charged to a booking with charge_to_room, don't count it here
        // It's already included in booking.totalAmount (counted in room revenue)
        if (o.bookingId && o.paymentMethod === 'charge_to_room') {
          return sum; // Skip - already counted in room revenue via booking.totalAmount
        }
        
        // Cash or card payment - count immediately if delivered
        if (o.paymentMethod === 'cash' || o.paymentMethod === 'card') {
          if (o.status === 'delivered') {
            return sum + orderTotal;
          }
          return sum;
        }
        
        // Separate charge (no bookingId) - count immediately if delivered
        if (!o.bookingId && o.status === 'delivered') {
          return sum + orderTotal;
        }
        
        return sum;
      }, 0);

    // Mini-bar revenue:
    // - Consumptions WITH bookingId: DON'T count (already included in booking.totalAmount which is counted in room revenue)
    // - Consumptions WITHOUT bookingId: Count immediately (separate charges)
    const miniBarRevenue = consumptions.reduce((sum, c) => {
      const consumptionTotal = Number(c.totalAmount) || 0;
      
      // If consumption is charged to a booking, don't count it here
      // It's already included in booking.totalAmount (counted in room revenue)
      if (c.bookingId) {
        return sum; // Skip - already counted in room revenue via booking.totalAmount
      }
      
      // Separate charge (no bookingId) - count immediately
      return sum + consumptionTotal;
    }, 0);

    // Event bookings revenue:
    // - Count bookings with status 'confirmed', 'completed', or 'in_progress' (revenue recognized when confirmed)
    // - Don't count 'inquiry' or 'cancelled' (inquiry is not confirmed, cancelled has no revenue)
    const eventRevenue = eventBookings
      .filter(b => {
        const status = b.status;
        return status === 'confirmed' || status === 'completed' || status === 'in_progress';
      })
      .reduce((sum, b) => {
        // Robust number conversion: handle null, undefined, NaN, and string values
        const totalCost = b.totalCost;
        if (totalCost === null || totalCost === undefined) {
          return sum;
        }
        const costValue = typeof totalCost === 'string' 
          ? parseFloat(totalCost.replace(/[^\d.-]/g, '')) || 0
          : Number(totalCost);
        return sum + (isNaN(costValue) ? 0 : costValue);
      }, 0);

    // Concierge revenue:
    // - Requests with status === 'completed'
    // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
    // - If paymentMethod === 'cash' or 'card': Count if paid === true
    // - If no bookingId: Count if paid === true
    const conciergeRevenue = conciergeRequests
      .filter(r => r.status === 'completed')
      .reduce((sum, r) => {
        const total = Number(r.total || r.actualCost) || 0;
        
        // Skip if charged to room with bookingId (already counted in room revenue)
        if (r.paymentMethod === 'charge_to_room' && r.bookingId) {
          return sum;
        }
        
        // Count if paid (cash/card) or no bookingId
        if (r.paid || !r.bookingId) {
          return sum + total;
        }
        
        return sum;
      }, 0);

    // Laundry revenue:
    // - Services with status === 'delivered'
    // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
    // - If paymentMethod === 'cash' or 'card': Count if paid === true
    // - If no bookingId: Count if paid === true
    const laundryRevenue = laundryServices
      .filter(s => s.status === 'delivered')
      .reduce((sum, s) => {
        const serviceTotal = Number(s.total) || 0;
        
        // Skip if charged to room with bookingId (already counted in room revenue)
        if (s.paymentMethod === 'charge_to_room' && s.bookingId) {
          return sum;
        }
        
        // Count if paid (cash/card) or no bookingId
        if (s.paid || !s.bookingId) {
          return sum + serviceTotal;
        }
        
        return sum;
      }, 0);

    // Restaurant revenue:
    // - Orders with status === 'completed' AND paid === true
    // - Only cash/card payments (no charge_to_room option)
    const restaurantRevenue = restaurantOrders
      .filter(o => {
        const isCompleted = o.status === 'completed';
        const isPaid = o.paid === true; // Explicit boolean check
        return isCompleted && isPaid;
      })
      .reduce((sum, o) => {
        const orderTotal = Number(o.total) || 0;
        return sum + orderTotal;
      }, 0);

    // Spa revenue:
    // - Appointments with status === 'completed'
    // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
    // - If paymentMethod === 'cash' or 'card': Count if paid === true
    // - If no bookingId: Count if paid === true
    const spaRevenue = spaAppointments
      .filter(a => a.status === 'completed')
      .reduce((sum, a) => {
        const appointmentTotal = Number(a.price) || 0;
        
        // Skip if charged to room with bookingId (already counted in room revenue)
        if (a.paymentMethod === 'charge_to_room' && a.bookingId) {
          return sum;
        }
        
        // Count if paid (cash/card) or no bookingId
        if (a.paid || !a.bookingId) {
          return sum + appointmentTotal;
        }
        
        return sum;
      }, 0);

    // Pool revenue:
    // - Access records with paid === true
    // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
    // - If paymentMethod === 'cash' or 'card': Count if paid === true
    // - If no bookingId: Count if paid === true
    const poolRevenue = poolAccessRecords
      .filter(a => a.paid === true && (a.price || 0) > 0)
      .reduce((sum, a) => {
        const accessTotal = Number(a.price) || 0;
        
        // Skip if charged to room with bookingId (already counted in room revenue)
        if (a.paymentMethod === 'charge_to_room' && a.bookingId) {
          return sum;
        }
        
        // Count if paid (cash/card) or no bookingId
        if (a.paid || !a.bookingId) {
          return sum + accessTotal;
        }
        
        return sum;
      }, 0);

    // Fitness revenue:
    // - Pay-per-day revenue: Sum of price from access records where paid === true and accessType === 'pay_per_day'
    // - Membership revenue: Sum of membershipPrice from all FitnessMember records (revenue recognized when membership is created)
    const fitnessPayPerDayRevenue = fitnessAccessRecords
      .filter(a => a.paid === true && (a.price || 0) > 0 && a.accessType === 'pay_per_day')
      .reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    
    const fitnessMembershipRevenue = fitnessMembers.reduce((sum, m) => {
      const price = Number(m.membershipPrice) || 0;
      return sum + price;
    }, 0);
    
    const fitnessRevenue = fitnessPayPerDayRevenue + fitnessMembershipRevenue;

    // Unexpected income revenue: Sum of all unexpected income entries
    const unexpectedIncomeRevenue = (unexpectedIncome || []).reduce((sum, i) => {
      const amount = i?.amount ? Number(i.amount) : 0;
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);

    const totalRevenue = roomRevenue + fbRevenue + roomServiceRevenue + miniBarRevenue + eventRevenue + conciergeRevenue + laundryRevenue + spaRevenue + restaurantRevenue + poolRevenue + fitnessRevenue + unexpectedIncomeRevenue;

    // Total expenses
    const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    // Net profit
    const netProfit = totalRevenue - totalExpenses;

    // Active guests (checked in)
    const activeGuests = bookings.filter(b => b.status === 'checked_in').length;

    // Occupancy rate
    const occupiedRooms = rooms.filter(r => r.status === 'occupied').length;
    const occupancyRate = rooms.length > 0 ? (occupiedRooms / rooms.length) * 100 : 0;

    // Today's check-ins
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCheckIns = bookings.filter(b => {
      const checkIn = new Date(b.checkIn);
      checkIn.setHours(0, 0, 0, 0);
      return checkIn.getTime() === today.getTime();
    }).length;

    // Pending orders
    const pendingOrders = orders.filter(o => 
      o.status === 'pending' || o.status === 'preparing'
    ).length;

    return {
      totalRevenue,
      roomRevenue,
      fbRevenue,
      roomServiceRevenue,
      miniBarRevenue,
      eventRevenue,
      conciergeRevenue,
      laundryRevenue,
      spaRevenue,
      restaurantRevenue,
      poolRevenue,
      fitnessRevenue,
      unexpectedIncomeRevenue,
      totalExpenses,
      netProfit,
      activeGuests,
      occupancyRate,
      totalRooms: rooms.length,
      occupiedRooms,
      todayCheckIns,
      pendingOrders,
    };
  }, [rooms, bookings, orders, roomServiceOrders, eventBookings, expenses, consumptions, conciergeRequests, laundryServices, spaAppointments, restaurantOrders, poolAccessRecords, fitnessAccessRecords, fitnessMembers, unexpectedIncome]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Welcome back! Here&apos;s your real-time overview.</p>
        </div>

        {/* Main Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-gray-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.totalRevenue)}</div>
              <p className="text-xs text-gray-500 mt-1">
                Rooms: {formatCurrency(stats.roomRevenue)} | F&B: {formatCurrency(stats.fbRevenue)} | Room Service: {formatCurrency(stats.roomServiceRevenue)} | Events: {formatCurrency(stats.eventRevenue)} | Mini-bar: {formatCurrency(stats.miniBarRevenue)} | Concierge: {formatCurrency(stats.conciergeRevenue)} | Laundry: {formatCurrency(stats.laundryRevenue)} | Spa: {formatCurrency(stats.spaRevenue)} | Restaurant: {formatCurrency(stats.restaurantRevenue)} | Pool: {formatCurrency(stats.poolRevenue)} | Fitness: {formatCurrency(stats.fitnessRevenue)} | Unexpected: {formatCurrency(stats.unexpectedIncomeRevenue)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Net Profit</CardTitle>
              <TrendingUp className="h-4 w-4 text-gray-600" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stats.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(stats.netProfit)}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                After expenses: {formatCurrency(stats.totalExpenses)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Active Guests</CardTitle>
              <Users className="h-4 w-4 text-gray-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.activeGuests}</div>
              <p className="text-xs text-gray-500 mt-1">
                {stats.todayCheckIns} check-in{stats.todayCheckIns !== 1 ? 's' : ''} today
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Occupancy Rate</CardTitle>
              <Home className="h-4 w-4 text-gray-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.occupancyRate.toFixed(1)}%</div>
              <p className="text-xs text-gray-500 mt-1">
                {stats.occupiedRooms} of {stats.totalRooms} rooms occupied
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link href="/dashboard/bookings">
                <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <Calendar className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-semibold">New Booking</p>
                      <p className="text-sm text-gray-600">Create reservation</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gray-400" />
                </div>
              </Link>

              <Link href="/dashboard/pos">
                <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
                      <ShoppingCart className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-semibold">POS Order</p>
                      <p className="text-sm text-gray-600">Process F&B order</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gray-400" />
                </div>
              </Link>

              <Link href="/dashboard/rooms">
                <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-purple-100 rounded-full flex items-center justify-center">
                      <Home className="h-5 w-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="font-semibold">Manage Rooms</p>
                      <p className="text-sm text-gray-600">Update room status</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gray-400" />
                </div>
              </Link>

              <Link href="/dashboard/reports">
                <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-orange-100 rounded-full flex items-center justify-center">
                      <DollarSign className="h-5 w-5 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-semibold">View Reports</p>
                      <p className="text-sm text-gray-600">Financial analytics</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-gray-400" />
                </div>
              </Link>
            </CardContent>
          </Card>

          {/* Today's Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Today&apos;s Activity
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <div>
                  <p className="font-semibold text-blue-900">Check-ins Today</p>
                  <p className="text-sm text-blue-700">{stats.todayCheckIns} arrivals</p>
                </div>
                <div className="text-2xl font-bold text-blue-600">{stats.todayCheckIns}</div>
              </div>

              <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                <div>
                  <p className="font-semibold text-green-900">Active Guests</p>
                  <p className="text-sm text-green-700">Currently in-house</p>
                </div>
                <div className="text-2xl font-bold text-green-600">{stats.activeGuests}</div>
              </div>

              <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                <div>
                  <p className="font-semibold text-orange-900">Pending Orders</p>
                  <p className="text-sm text-orange-700">Need attention</p>
                </div>
                <div className="text-2xl font-bold text-orange-600">{stats.pendingOrders}</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
