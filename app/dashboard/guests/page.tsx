'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Download, 
  Users,
  Search,
  Mail,
  Phone,
  MapPin,
  Calendar,
  X
} from 'lucide-react';
import { useBookings } from '@/hooks/useBookings';
import { useOrders } from '@/hooks/useOrders';
import { useSpaAppointments } from '@/hooks/useSpaAppointments';
import { useConciergeRequests } from '@/hooks/useConciergeRequests';
import { useLaundryServices } from '@/hooks/useLaundryServices';
import { useRoomServiceOrders } from '@/hooks/useRoomServiceOrders';
import { useRooms } from '@/hooks/useRooms';
import { formatCurrency } from '@/lib/utils';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';

export default function GuestsPage() {
  const { bookings } = useBookings();
  const { orders } = useOrders();
  const { appointments: spaAppointments } = useSpaAppointments();
  const { requests: conciergeRequests } = useConciergeRequests();
  const { services: laundryServices } = useLaundryServices();
  const { orders: roomServiceOrders } = useRoomServiceOrders();
  const { rooms } = useRooms();
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Filter bookings by date range
  const filteredBookings = useMemo(() => {
    if (!startDate && !endDate) return bookings;
    
    return bookings.filter(booking => {
      const checkInDate = new Date(booking.checkIn);
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(endDate) : null;
      
      if (start && end) {
        return checkInDate >= start && checkInDate <= end;
      } else if (start) {
        return checkInDate >= start;
      } else if (end) {
        return checkInDate <= end;
      }
      return true;
    });
  }, [bookings, startDate, endDate]);

  // Get unique guests from filtered bookings
  const guests = useMemo(() => {
    const guestMap = new Map();
    
    filteredBookings.forEach(booking => {
      const idNumber = booking.guestDetails.idNumber;
      
      // Calculate base room charge from room price and dates (not from booking.totalAmount which may include services)
      const room = rooms.find(r => r.id === booking.roomId);
      let baseRoomCharge = 0;
      if (room) {
        const checkIn = new Date(booking.checkIn);
        const checkOut = new Date(booking.checkOut);
        if (booking.bookingType === 'nightly') {
          const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
          baseRoomCharge = room.price * nights;
        } else {
          // Hourly booking
          const hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
          baseRoomCharge = room.hourlyRate * hours;
        }
      }
      
      // Calculate F&B charges (regular orders charged to room)
      const fbCharges = orders
        .filter(order => 
          order.bookingId === booking.id && 
          order.paymentMethod === 'charge_to_room'
        )
        .reduce((sum, order) => sum + order.total, 0);
      
      // Calculate room service charges (charged to room)
      const roomServiceCharges = roomServiceOrders
        .filter(order => 
          order.bookingId === booking.id && 
          order.paymentMethod === 'charge_to_room' &&
          order.status === 'delivered'
        )
        .reduce((sum, order) => sum + order.total, 0);
      
      // Calculate spa charges (charged to room)
      const spaCharges = spaAppointments
        .filter(appointment => 
          appointment.bookingId === booking.id && 
          appointment.paymentMethod === 'charge_to_room' &&
          appointment.status === 'completed'
        )
        .reduce((sum, appointment) => sum + (Number(appointment.price) || 0), 0);
      
      // Calculate concierge charges (charged to room)
      const conciergeCharges = conciergeRequests
        .filter(request => 
          request.bookingId === booking.id && 
          request.paymentMethod === 'charge_to_room' &&
          request.status === 'completed'
        )
        .reduce((sum, request) => sum + (Number(request.total || request.actualCost) || 0), 0);
      
      // Calculate laundry charges (charged to room)
      const laundryCharges = laundryServices
        .filter(service => 
          service.bookingId === booking.id && 
          service.paymentMethod === 'charge_to_room' &&
          service.status === 'delivered'
        )
        .reduce((sum, service) => sum + (Number(service.total) || 0), 0);
      
      // Total spent = base room charge + all services charged to room
      const totalSpent = baseRoomCharge + fbCharges + roomServiceCharges + spaCharges + conciergeCharges + laundryCharges;
      
      if (!guestMap.has(idNumber)) {
        guestMap.set(idNumber, {
          ...booking.guestDetails,
          totalBookings: 1,
          totalSpent: totalSpent,
          lastVisit: booking.checkOut,
          status: booking.status,
        });
      } else {
        const existing = guestMap.get(idNumber);
        existing.totalBookings += 1;
        existing.totalSpent += totalSpent;
        if (booking.checkOut > existing.lastVisit) {
          existing.lastVisit = booking.checkOut;
          existing.status = booking.status;
        }
      }
    });

    return Array.from(guestMap.values());
  }, [filteredBookings, orders, roomServiceOrders, spaAppointments, conciergeRequests, laundryServices, rooms]);

  // Filter guests
  const filteredGuests = guests.filter(guest => {
    const searchLower = searchQuery.toLowerCase();
    return (
      guest.name.toLowerCase().includes(searchLower) ||
      (guest.email && guest.email.toLowerCase().includes(searchLower)) ||
      (guest.phone && guest.phone.toLowerCase().includes(searchLower)) ||
      guest.idNumber.toLowerCase().includes(searchLower)
    );
  });

  const clearFilters = () => {
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
  };

  const exportToExcel = () => {
    try {
      const exportData = filteredGuests.map(guest => ({
        'Name': guest.name,
        'Email': guest.email || '-',
        'Phone': guest.phone || '-',
        'ID Number': guest.idNumber,
        'Nationality': guest.nationality || '-',
        'Address': guest.address || '-',
        'Total Bookings': guest.totalBookings,
        'Total Spent': Math.round(guest.totalSpent).toLocaleString('en-US') + ' MMK',
        'Last Visit': guest.lastVisit.toLocaleDateString(),
        'Status': guest.status,
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Guests');

      // Auto-size columns
      const maxWidth = 50;
      const columns = Object.keys(exportData[0] || {});
      ws['!cols'] = columns.map(() => ({ wch: maxWidth }));

      const dateRange = startDate || endDate 
        ? `_${startDate || 'start'}_to_${endDate || 'end'}`
        : '';
      XLSX.writeFile(wb, `Guests${dateRange}_${new Date().toISOString().split('T')[0]}.xlsx`);
      toast.success('Guest list exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export guest list');
    }
  };

  const exportToGoogleSheets = () => {
    try {
      // Create CSV for Google Sheets
      const headers = ['Name', 'Email', 'Phone', 'ID Number', 'Nationality', 'Address', 'Total Bookings', 'Total Spent', 'Last Visit', 'Status'];
      const rows = filteredGuests.map(guest => [
        guest.name,
        guest.email || '-',
        guest.phone || '-',
        guest.idNumber,
        guest.nationality || '-',
        guest.address || '-',
        guest.totalBookings,
        guest.totalSpent.toFixed(2),
        guest.lastVisit.toLocaleDateString(),
        guest.status
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      const dateRange = startDate || endDate 
        ? `_${startDate || 'start'}_to_${endDate || 'end'}`
        : '';
      link.download = `Guests${dateRange}_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();

      toast.success('CSV exported - Upload to Google Sheets');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export CSV');
    }
  };

  const stats = {
    total: guests.length,
    active: guests.filter(g => g.status === 'checked_in').length,
    returning: guests.filter(g => g.totalBookings > 1).length,
    totalRevenue: guests.reduce((sum, g) => sum + g.totalSpent, 0),
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Guest Directory</h1>
            <p className="text-gray-600 mt-1">View and export guest information</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={exportToGoogleSheets} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
            <Button onClick={exportToExcel}>
              <Download className="h-4 w-4 mr-2" />
              Export Excel
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Guests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Currently In-House</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.active}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Returning Guests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.returning}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{formatCurrency(stats.totalRevenue)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filters */}
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name, email, or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="text-sm font-medium text-gray-700 mb-1 block">
                  Check-in From
                </label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full"
                />
              </div>
              
              <div className="flex-1 min-w-[200px]">
                <label className="text-sm font-medium text-gray-700 mb-1 block">
                  Check-in To
                </label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full"
                />
              </div>
              
              {(startDate || endDate || searchQuery) && (
                <Button 
                  variant="outline" 
                  onClick={clearFilters}
                  className="flex items-center gap-2"
                >
                  <X className="h-4 w-4" />
                  Clear Filters
                </Button>
              )}
            </div>
            
            {(startDate || endDate) && (
              <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-50 p-2 rounded">
                <Calendar className="h-4 w-4" />
                <span>
                  Showing guests with check-in dates 
                  {startDate && ` from ${new Date(startDate).toLocaleDateString()}`}
                  {endDate && ` to ${new Date(endDate).toLocaleDateString()}`}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Guests List */}
        {filteredGuests.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Users className="h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {guests.length === 0 ? 'No Guests Yet' : 'No Guests Found'}
              </h3>
              <p className="text-gray-600">
                {guests.length === 0 
                  ? 'Guests will appear here after their first booking'
                  : 'Try adjusting your search query'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGuests.map((guest, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-lg">
                        {guest.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <CardTitle className="text-lg">{guest.name}</CardTitle>
                        <Badge 
                          className={`mt-1 ${
                            guest.status === 'checked_in' 
                              ? 'bg-green-100 text-green-800 border-green-200' 
                              : 'bg-gray-100 text-gray-800 border-gray-200'
                          }`} 
                          variant="outline"
                        >
                          {guest.status === 'checked_in' ? 'In-House' : 'Past Guest'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Mail className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{guest.email || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Phone className="h-4 w-4 flex-shrink-0" />
                    <span>{guest.phone || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <MapPin className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{guest.nationality || '-'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4 flex-shrink-0" />
                    <span>Last visit: {guest.lastVisit.toLocaleDateString()}</span>
                  </div>

                  <div className="pt-2 border-t grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-500">Total Bookings</p>
                      <p className="font-bold text-lg">{guest.totalBookings}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Total Spent</p>
                      <p className="font-bold text-lg text-green-600">{formatCurrency(guest.totalSpent)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
