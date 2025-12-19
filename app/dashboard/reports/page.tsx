'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { 
  Download, 
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  FileText
} from 'lucide-react';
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
import { Order, MiniBarConsumption, RoomServiceOrder } from '@/types';
import { formatCurrency } from '@/lib/utils';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

export default function ReportsPage() {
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
  
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Filter data by date range
  // Note: For revenue recognition, we filter by:
  // - Room revenue: updatedAt date for checked_out bookings (when checkout actually happened), checkOut date for others
  // - F&B/Mini-bar charged to booking: booking's updatedAt date if checked_out, otherwise checkOut date
  // - Separate charges: createdAt date
  const filteredData = useMemo(() => {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();
    // Set end date to end of day for inclusive filtering
    end.setHours(23, 59, 59, 999);

    // Create booking lookup map for efficient status and date checking
    const bookingMap = new Map(bookings.map(b => [b.id, b]));

    return {
      bookings: bookings.filter(b => {
        // For room revenue, use updatedAt if checked_out (actual checkout date), otherwise use checkOut date
        const date = b.status === 'checked_out' ? b.updatedAt : b.checkOut;
        return date >= start && date <= end;
      }),
      orders: orders.filter(o => {
        // For orders charged to booking, use booking's updatedAt if checked_out, otherwise checkOut date
        // For separate charges, filter by createdAt date
        if (o.bookingId) {
          const booking = bookingMap.get(o.bookingId);
          if (booking) {
            // Use updatedAt if booking is checked_out (when revenue is actually recognized), otherwise use checkOut date
            const date = booking.status === 'checked_out' ? booking.updatedAt : booking.checkOut;
            return date >= start && date <= end;
          }
        }
        // Separate charge - filter by creation date
        const date = o.createdAt;
        return date >= start && date <= end;
      }),
      expenses: expenses.filter(e => {
        const date = e.date;
        return date >= start && date <= end;
      }),
      consumptions: consumptions.filter(c => {
        // For consumptions charged to booking, use booking's updatedAt if checked_out, otherwise checkOut date
        // For separate charges, filter by createdAt date
        if (c.bookingId) {
          const booking = bookingMap.get(c.bookingId);
          if (booking) {
            // Use updatedAt if booking is checked_out (when revenue is actually recognized), otherwise use checkOut date
            const date = booking.status === 'checked_out' ? booking.updatedAt : booking.checkOut;
            return date >= start && date <= end;
          }
        }
        // Separate charge - filter by creation date
        const date = c.createdAt;
        return date >= start && date <= end;
      }),
      roomServiceOrders: roomServiceOrders.filter(o => {
        // For room service orders charged to booking with charge_to_room, use booking's updatedAt if checked_out, otherwise checkOut date
        // For cash/card payments, filter by deliveredAt date (when revenue is recognized)
        // For separate charges, filter by createdAt date
        if (o.bookingId && o.paymentMethod === 'charge_to_room') {
          const booking = bookingMap.get(o.bookingId);
          if (booking) {
            // Use updatedAt if booking is checked_out (when revenue is actually recognized), otherwise use checkOut date
            const date = booking.status === 'checked_out' ? booking.updatedAt : booking.checkOut;
            return date >= start && date <= end;
          }
        }
        // Cash or card payment - filter by deliveredAt date if delivered
        if (o.paymentMethod === 'cash' || o.paymentMethod === 'card') {
          if (o.status === 'delivered' && o.deliveredAt) {
            return o.deliveredAt >= start && o.deliveredAt <= end;
          }
          return false; // Don't count if not delivered
        }
        // Separate charge (no bookingId) - filter by deliveredAt if delivered, otherwise createdAt
        if (o.status === 'delivered' && o.deliveredAt) {
          return o.deliveredAt >= start && o.deliveredAt <= end;
        }
        // Not delivered yet - filter by creation date
        const date = o.createdAt;
        return date >= start && date <= end;
      }),
      eventBookings: eventBookings.filter(b => {
        // For event bookings, filter by the date when revenue was recognized
        // Revenue is recognized when status is 'confirmed' or 'completed'
        // - If status is 'confirmed' or 'completed', use updatedAt (when it was confirmed/updated)
        // - For other statuses, use createdAt (not yet recognized as revenue)
        // This ensures events that were created as 'inquiry' and later confirmed are filtered
        // by when they were confirmed, not when they were initially created
        const date = (b.status === 'confirmed' || b.status === 'completed' || b.status === 'in_progress')
          ? b.updatedAt
          : b.createdAt;
        return date >= start && date <= end;
      }),
      conciergeRequests: conciergeRequests.filter(r => {
        // For concierge requests, filter by completedAt date (when revenue is recognized)
        // If not completed yet, filter by createdAt
        if (r.status === 'completed' && r.completedAt) {
          const date = r.completedAt;
          return date >= start && date <= end;
        }
        // Not completed - filter by creation date
        const date = r.createdAt;
        return date >= start && date <= end;
      }),
      laundryServices: laundryServices.filter(s => {
        // For laundry services, filter by deliveredAt date (when revenue is recognized)
        // If not delivered yet, filter by createdAt
        if (s.status === 'delivered' && s.deliveredAt) {
          const date = s.deliveredAt;
          return date >= start && date <= end;
        }
        // Not delivered - filter by creation date
        const date = s.createdAt;
        return date >= start && date <= end;
      }),
      spaAppointments: spaAppointments.filter(a => {
        // For spa appointments, filter by completedAt date (when revenue is recognized)
        // If not completed yet, filter by createdAt
        if (a.status === 'completed' && a.completedAt) {
          const date = a.completedAt;
          return date >= start && date <= end;
        }
        // Not completed - filter by creation date
        const date = a.createdAt;
        return date >= start && date <= end;
      }),
      restaurantOrders: restaurantOrders.filter(o => {
        // For restaurant orders, filter by completedAt date if completed and paid (when revenue is recognized)
        // If not completed yet, filter by createdAt
        if (o.status === 'completed' && o.paid && o.completedAt) {
          const date = o.completedAt;
          return date >= start && date <= end;
        }
        // Not completed or not paid - filter by creation date
        const date = o.createdAt;
        return date >= start && date <= end;
      }),
      poolAccess: poolAccessRecords.filter(a => {
        // For pool access, filter by checkInTime date (when access was granted)
        // Only count paid access records
        if (a.paid && a.price && a.price > 0) {
          const date = a.checkInTime;
          return date >= start && date <= end;
        }
        return false;
      }),
      fitnessAccess: fitnessAccessRecords.filter(a => {
        // For fitness access, filter by checkInTime date (when access was granted)
        // Only count paid pay-per-day access records
        if (a.paid && a.price && a.price > 0 && a.accessType === 'pay_per_day') {
          const date = a.checkInTime;
          return date >= start && date <= end;
        }
        return false;
      }),
      fitnessMembers: fitnessMembers.filter(m => {
        // For fitness members, filter by createdAt date (when membership was purchased/paid)
        const date = m.createdAt;
        return date >= start && date <= end;
      }),
      unexpectedIncome: unexpectedIncome.filter(i => {
        // For unexpected income, filter by date
        const date = i.date;
        return date >= start && date <= end;
      }),
    };
  }, [bookings, orders, roomServiceOrders, eventBookings, expenses, consumptions, conciergeRequests, laundryServices, spaAppointments, restaurantOrders, poolAccessRecords, fitnessAccessRecords, fitnessMembers, unexpectedIncome, startDate, endDate]);

  // Calculate revenue with proper recognition logic
  // Create booking lookup map for efficient status checking
  const bookingMap = useMemo(() => 
    new Map(bookings.map(b => [b.id, b])), 
    [bookings]
  );

  // Room revenue: Only count checked_out bookings (revenue recognized at checkout)
  const roomRevenue = filteredData.bookings
    .filter(b => b.status === 'checked_out')
    .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
  
  // F&B revenue: 
  // - Orders WITH bookingId: Only count if booking is checked_out
  // - Orders WITHOUT bookingId: Count immediately (separate charges)
  // Handle both old (totalAmount) and new (total) field names for backwards compatibility
  const fbRevenue = filteredData.orders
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

  // Mini-bar revenue:
  // - Consumptions WITH bookingId: DON'T count (already included in booking.totalAmount which is counted in room revenue)
  // - Consumptions WITHOUT bookingId: Count immediately (separate charges)
  const miniBarRevenue = filteredData.consumptions.reduce((sum, c: MiniBarConsumption) => {
    const consumptionTotal = Number(c.totalAmount) || 0;
    
    // If consumption is charged to a booking, don't count it here
    // It's already included in booking.totalAmount (counted in room revenue)
    if (c.bookingId) {
      return sum; // Skip - already counted in room revenue via booking.totalAmount
    }
    
    // Separate charge (no bookingId) - count immediately
    return sum + consumptionTotal;
  }, 0);

  // Room service revenue:
  // - Orders WITH bookingId and paymentMethod === 'charge_to_room': DON'T count (already included in booking.totalAmount which is counted in room revenue)
  // - Orders WITH paymentMethod === 'cash' or 'card': Count immediately if status === 'delivered'
  // - Orders WITHOUT bookingId: Count immediately if status === 'delivered'
  const roomServiceRevenue = filteredData.roomServiceOrders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o: RoomServiceOrder) => {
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

  // Event bookings revenue:
  // - Count bookings with status 'confirmed', 'completed', or 'in_progress' (revenue recognized when confirmed)
  // - Don't count 'inquiry' or 'cancelled' (inquiry is not confirmed, cancelled has no revenue)
  const eventRevenue = filteredData.eventBookings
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
  const conciergeRevenue = filteredData.conciergeRequests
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
  const laundryRevenue = filteredData.laundryServices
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

  // Spa revenue:
  // - Appointments with status === 'completed'
  // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
  // - If paymentMethod === 'cash' or 'card': Count if paid === true
  // - If no bookingId: Count if paid === true
  const spaRevenue = filteredData.spaAppointments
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

  // Restaurant revenue:
  // - Orders with status === 'completed' AND paid === true
  // - Only cash/card payments (no charge_to_room option)
  const restaurantRevenue = filteredData.restaurantOrders
    .filter(o => {
      const isCompleted = o.status === 'completed';
      const isPaid = o.paid === true; // Explicit boolean check
      return isCompleted && isPaid;
    })
    .reduce((sum, o) => {
      const orderTotal = Number(o.total) || 0;
      return sum + orderTotal;
    }, 0);

  // Pool revenue:
  // - Access records with paid === true
  // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
  // - If paymentMethod === 'cash' or 'card': Count if paid === true
  // - If no bookingId: Count if paid === true
  const poolRevenue = filteredData.poolAccess.reduce((sum, a) => {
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
  // - Pay-per-day revenue: Sum of price from filtered access records where paid === true and accessType === 'pay_per_day'
  // - Membership revenue: Sum of membershipPrice from filtered member records
  const fitnessPayPerDayRevenue = filteredData.fitnessAccess.reduce((sum, a) => {
    const price = Number(a.price) || 0;
    return sum + price;
  }, 0);
  
  const fitnessMembershipRevenue = filteredData.fitnessMembers.reduce((sum, m) => {
    const price = Number(m.membershipPrice) || 0;
    return sum + price;
  }, 0);
  
  const fitnessRevenue = fitnessPayPerDayRevenue + fitnessMembershipRevenue;

  // Unexpected income revenue: Sum of all filtered unexpected income entries
  const unexpectedIncomeRevenue = (filteredData.unexpectedIncome || []).reduce((sum, i) => {
    const amount = i?.amount ? Number(i.amount) : 0;
    return sum + (isNaN(amount) ? 0 : amount);
  }, 0);

  const totalRevenue = roomRevenue + fbRevenue + roomServiceRevenue + miniBarRevenue + eventRevenue + conciergeRevenue + laundryRevenue + spaRevenue + restaurantRevenue + poolRevenue + fitnessRevenue + unexpectedIncomeRevenue;

  // Calculate expenses
  const totalExpenses = filteredData.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // Calculate profit
  const netProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  // Export to Excel
  const exportToExcel = () => {
    try {
      // Income Statement
      const incomeStatement = [
        ['INCOME STATEMENT'],
        [`Period: ${startDate || 'Month Start'} to ${endDate || 'Today'}`],
        [],
        ['REVENUE'],
        ['Room Revenue', Math.round(roomRevenue).toLocaleString('en-US')],
        ['F&B Revenue', Math.round(fbRevenue).toLocaleString('en-US')],
        ['Room Service Revenue', Math.round(roomServiceRevenue).toLocaleString('en-US')],
        ['Event Revenue', Math.round(eventRevenue).toLocaleString('en-US')],
        ['Mini-bar Revenue', Math.round(miniBarRevenue).toLocaleString('en-US')],
        ['Concierge Revenue', Math.round(conciergeRevenue).toLocaleString('en-US')],
        ['Laundry Revenue', Math.round(laundryRevenue).toLocaleString('en-US')],
        ['Spa Revenue', Math.round(spaRevenue).toLocaleString('en-US')],
        ['Restaurant Revenue', Math.round(restaurantRevenue).toLocaleString('en-US')],
        ['Pool Revenue', Math.round(poolRevenue).toLocaleString('en-US')],
        ['Fitness Revenue', Math.round(fitnessRevenue).toLocaleString('en-US')],
        ['Unexpected Income', Math.round(unexpectedIncomeRevenue).toLocaleString('en-US')],
        ['Total Revenue', Math.round(totalRevenue).toLocaleString('en-US')],
        [],
        ['EXPENSES'],
      ];

      // Group expenses by category
      const expensesByCategory: Record<string, number> = {};
      filteredData.expenses.forEach(e => {
        expensesByCategory[e.category] = (expensesByCategory[e.category] || 0) + e.amount;
      });

      Object.entries(expensesByCategory).forEach(([category, amount]) => {
        incomeStatement.push([category.charAt(0).toUpperCase() + category.slice(1), Math.round(amount).toLocaleString('en-US')]);
      });

      incomeStatement.push(
        ['Total Expenses', Math.round(totalExpenses).toLocaleString('en-US')],
        [],
        ['NET PROFIT', Math.round(netProfit).toLocaleString('en-US')],
        ['Profit Margin (%)', profitMargin.toFixed(2)]
      );

      // Bookings Report
      const bookingsReport = [
        ['BOOKINGS REPORT'],
        [],
        ['Guest Name', 'Room', 'Check-In', 'Check-Out', 'Nights', 'Amount', 'Status']
      ];

      filteredData.bookings.forEach(b => {
        const nights = Math.ceil((b.checkOut.getTime() - b.checkIn.getTime()) / (1000 * 60 * 60 * 24));
        bookingsReport.push([
          b.guestDetails.name,
          b.roomId,
          b.checkIn.toLocaleDateString(),
          b.checkOut.toLocaleDateString(),
          nights.toString(),
          Math.round(b.totalAmount || 0).toLocaleString('en-US'),
          b.status
        ]);
      });

      // Orders Report
      const ordersReport = [
        ['ORDERS REPORT'],
        [],
        ['Date', 'Items', 'Amount', 'Payment Method', 'Room', 'Status']
      ];

      filteredData.orders.forEach(o => {
        ordersReport.push([
          o.createdAt.toLocaleDateString(),
          o.items.map(i => `${i.quantity}x ${i.name}`).join(', '),
          Math.round(o.total || (o as Order & { totalAmount?: number }).totalAmount || 0).toLocaleString('en-US'),
          o.paymentMethod,
          o.bookingId || 'Walk-in',
          o.status
        ]);
      });

      // Expenses Report
      const expensesReport = [
        ['EXPENSES REPORT'],
        [],
        ['Date', 'Description', 'Category', 'Amount']
      ];

      filteredData.expenses.forEach(e => {
        expensesReport.push([
          e.date.toLocaleDateString(),
          e.description,
          e.category,
          Math.round(e.amount || 0).toLocaleString('en-US')
        ]);
      });

      // Create workbook
      const wb = XLSX.utils.book_new();
      
      const ws1 = XLSX.utils.aoa_to_sheet(incomeStatement);
      const ws2 = XLSX.utils.aoa_to_sheet(bookingsReport);
      const ws3 = XLSX.utils.aoa_to_sheet(ordersReport);
      const ws4 = XLSX.utils.aoa_to_sheet(expensesReport);

      XLSX.utils.book_append_sheet(wb, ws1, 'Income Statement');
      XLSX.utils.book_append_sheet(wb, ws2, 'Bookings');
      XLSX.utils.book_append_sheet(wb, ws3, 'Orders');
      XLSX.utils.book_append_sheet(wb, ws4, 'Expenses');

      // Save file
      XLSX.writeFile(wb, `Financial_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Excel report exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    }
  };

  // Chart data
  const revenueExpenseData = [
    { name: 'Room Revenue', value: roomRevenue, fill: '#10b981' },
    { name: 'F&B Revenue', value: fbRevenue, fill: '#3b82f6' },
    { name: 'Room Service Revenue', value: roomServiceRevenue, fill: '#f59e0b' },
    { name: 'Event Revenue', value: eventRevenue, fill: '#ec4899' },
    { name: 'Mini-bar Revenue', value: miniBarRevenue, fill: '#8b5cf6' },
    { name: 'Concierge Revenue', value: conciergeRevenue, fill: '#06b6d4' },
    { name: 'Laundry Revenue', value: laundryRevenue, fill: '#14b8a6' },
    { name: 'Spa Revenue', value: spaRevenue, fill: '#a855f7' },
    { name: 'Restaurant Revenue', value: restaurantRevenue, fill: '#f97316' },
    { name: 'Pool Revenue', value: poolRevenue, fill: '#0ea5e9' },
    { name: 'Fitness Revenue', value: fitnessRevenue, fill: '#10b981' },
    { name: 'Unexpected Income', value: unexpectedIncomeRevenue, fill: '#84cc16' },
    { name: 'Expenses', value: totalExpenses, fill: '#ef4444' },
  ];

  const profitData = [
    { name: 'Revenue', amount: totalRevenue },
    { name: 'Expenses', amount: totalExpenses },
    { name: 'Profit', amount: netProfit },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Financial Reports</h1>
            <p className="text-gray-600 mt-1">Income statements, P&L, and Excel export</p>
          </div>
          <Button onClick={exportToExcel}>
            <Download className="h-4 w-4 mr-2" />
            Export to Excel
          </Button>
        </div>

        {/* Date Range Filter */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Select Date Range
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 items-end">
              <div className="flex-1">
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="flex-1">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
                  setStartDate(firstDay.toISOString().split('T')[0]);
                  setEndDate(new Date().toISOString().split('T')[0]);
                }}
              >
                This Month
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Financial Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Total Revenue
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(totalRevenue)}</div>
              <p className="text-xs text-gray-500 mt-1">
                Room: {formatCurrency(roomRevenue)} | F&B: {formatCurrency(fbRevenue)} | Room Service: {formatCurrency(roomServiceRevenue)} | Events: {formatCurrency(eventRevenue)} | Mini-bar: {formatCurrency(miniBarRevenue)} | Concierge: {formatCurrency(conciergeRevenue)} | Laundry: {formatCurrency(laundryRevenue)} | Spa: {formatCurrency(spaRevenue)} | Restaurant: {formatCurrency(restaurantRevenue)} | Pool: {formatCurrency(poolRevenue)} | Fitness: {formatCurrency(fitnessRevenue)} | Unexpected: {formatCurrency(unexpectedIncomeRevenue)}
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                Total Expenses
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{formatCurrency(totalExpenses)}</div>
              <p className="text-xs text-gray-500 mt-1">{filteredData.expenses.length} transactions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Net Profit
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(netProfit)}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {netProfit >= 0 ? 'Profit' : 'Loss'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Profit Margin
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${profitMargin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {profitMargin.toFixed(1)}%
              </div>
              <p className="text-xs text-gray-500 mt-1">Net margin</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pie Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Revenue & Expense Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={revenueExpenseData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${Math.round(value).toLocaleString('en-US')} MMK`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {revenueExpenseData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Bar Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Financial Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={profitData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="amount" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Income Statement */}
        <Card>
          <CardHeader>
            <CardTitle>Income Statement (Profit & Loss)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Revenue Section */}
              <div>
                <h3 className="font-semibold text-lg mb-3 text-green-600">REVENUE</h3>
                <div className="space-y-2 pl-4">
                  <div className="flex justify-between">
                    <span>Room Revenue</span>
                    <span className="font-medium">{formatCurrency(roomRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>F&B Revenue</span>
                    <span className="font-medium">{formatCurrency(fbRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Room Service Revenue</span>
                    <span className="font-medium">{formatCurrency(roomServiceRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Event Revenue</span>
                    <span className="font-medium">{formatCurrency(eventRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mini-bar Revenue</span>
                    <span className="font-medium">{formatCurrency(miniBarRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Concierge Revenue</span>
                    <span className="font-medium">{formatCurrency(conciergeRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Laundry Revenue</span>
                    <span className="font-medium">{formatCurrency(laundryRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Spa Revenue</span>
                    <span className="font-medium">{formatCurrency(spaRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Restaurant Revenue</span>
                    <span className="font-medium">{formatCurrency(restaurantRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Pool Revenue</span>
                    <span className="font-medium">{formatCurrency(poolRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Fitness Revenue</span>
                    <span className="font-medium">{formatCurrency(fitnessRevenue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Unexpected Income</span>
                    <span className="font-medium">{formatCurrency(unexpectedIncomeRevenue)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2 font-bold">
                    <span>Total Revenue</span>
                    <span className="text-green-600">{formatCurrency(totalRevenue)}</span>
                  </div>
                </div>
              </div>

              {/* Expenses Section */}
              <div>
                <h3 className="font-semibold text-lg mb-3 text-red-600">EXPENSES</h3>
                <div className="space-y-2 pl-4">
                  {Object.entries(
                    filteredData.expenses.reduce((acc, e) => {
                      acc[e.category] = (acc[e.category] || 0) + e.amount;
                      return acc;
                    }, {} as Record<string, number>)
                  ).map(([category, amount]) => (
                    <div key={category} className="flex justify-between">
                      <span className="capitalize">{category}</span>
                      <span className="font-medium">{formatCurrency(amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-2 font-bold">
                    <span>Total Expenses</span>
                    <span className="text-red-600">{formatCurrency(totalExpenses)}</span>
                  </div>
                </div>
              </div>

              {/* Net Profit */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="flex justify-between items-center">
                  <span className="text-xl font-bold">NET PROFIT</span>
                  <span className={`text-2xl font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(netProfit)}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-2 text-sm">
                  <span className="text-gray-600">Profit Margin</span>
                  <span className="font-semibold">{profitMargin.toFixed(2)}%</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
