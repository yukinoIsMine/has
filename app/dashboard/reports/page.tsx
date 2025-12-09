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
import { useExpenses } from '@/hooks/useExpenses';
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
  const { expenses } = useExpenses();
  
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Filter data by date range
  const filteredData = useMemo(() => {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();

    return {
      bookings: bookings.filter(b => {
        const date = b.checkIn;
        return date >= start && date <= end;
      }),
      orders: orders.filter(o => {
        const date = o.createdAt;
        return date >= start && date <= end;
      }),
      expenses: expenses.filter(e => {
        const date = e.date;
        return date >= start && date <= end;
      }),
    };
  }, [bookings, orders, expenses, startDate, endDate]);

  // Calculate revenue (only confirmed bookings and completed orders)
  const roomRevenue = filteredData.bookings
    .filter(b => b.status === 'checked_in' || b.status === 'checked_out')
    .reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
  
  // F&B revenue (all orders except cancelled)
  // Handle both old (totalAmount) and new (total) field names for backwards compatibility
  const fbRevenue = filteredData.orders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (Number(o.total || (o as any).totalAmount) || 0), 0);

  const totalRevenue = roomRevenue + fbRevenue;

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
          Math.round(o.total || (o as any).totalAmount || 0).toLocaleString('en-US'),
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
                Room: {formatCurrency(roomRevenue)} | F&B: {formatCurrency(fbRevenue)}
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
