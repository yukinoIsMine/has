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
import { useExpenses } from '@/hooks/useExpenses';
import { formatCurrency } from '@/lib/utils';
import Link from 'next/link';

export default function DashboardPage() {
  const { rooms } = useRooms();
  const { bookings } = useBookings();
  const { orders } = useOrders();
  const { expenses } = useExpenses();

  // Calculate real-time statistics
  const stats = useMemo(() => {
    // Room revenue (checked in and checked out bookings)
    const roomRevenue = bookings
      .filter(b => b.status === 'checked_in' || b.status === 'checked_out')
      .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);

    // F&B revenue (all orders except cancelled)
    // Handle both old (totalAmount) and new (total) field names for backwards compatibility
    const fbRevenue = orders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (Number(o.total || (o as any).totalAmount) || 0), 0);

    const totalRevenue = roomRevenue + fbRevenue;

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
      totalExpenses,
      netProfit,
      activeGuests,
      occupancyRate,
      totalRooms: rooms.length,
      occupiedRooms,
      todayCheckIns,
      pendingOrders,
    };
  }, [rooms, bookings, orders, expenses]);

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
                Rooms: {formatCurrency(stats.roomRevenue)} | F&B: {formatCurrency(stats.fbRevenue)}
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
