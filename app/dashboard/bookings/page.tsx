'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Plus, 
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useRooms } from '@/hooks/useRooms';
import { useBookings } from '@/hooks/useBookings';
import { Booking } from '@/types';
import { BookingFormDialog } from '@/components/bookings/BookingFormDialog';
import { BookingDetailsDialog } from '@/components/bookings/BookingDetailsDialog';

function getDateRange(start: Date, days: number): Date[] {
  const dates: Date[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    dates.push(date);
  }
  return dates;
}

function isSameDay(date1: Date, date2: Date): boolean {
  return date1.getFullYear() === date2.getFullYear() &&
         date1.getMonth() === date2.getMonth() &&
         date1.getDate() === date2.getDate();
}

export default function BookingsPage() {
  const { rooms } = useRooms();
  const { bookings } = useBookings();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  const daysToShow = 14; // Show 2 weeks

  const dates = useMemo(() => getDateRange(currentDate, daysToShow), [currentDate, daysToShow]);

  const previousWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() - 7);
    setCurrentDate(newDate);
  };

  const nextWeek = () => {
    const newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + 7);
    setCurrentDate(newDate);
  };

  const today = () => {
    setCurrentDate(new Date());
  };

  const getBookingsForRoomAndDate = (roomId: string, date: Date): Booking[] => {
    return bookings.filter(booking => {
      if (booking.roomId !== roomId) return false;
      if (booking.status === 'cancelled') return false;
      
      const checkIn = new Date(booking.checkIn);
      const checkOut = new Date(booking.checkOut);
      
      return date >= checkIn && date < checkOut;
    });
  };

  const stats = {
    total: bookings.length,
    active: bookings.filter(b => b.status === 'checked_in').length,
    pending: bookings.filter(b => b.status === 'pending').length,
    completed: bookings.filter(b => b.status === 'checked_out').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Bookings Calendar</h1>
            <p className="text-gray-600 mt-1">Visual room availability and booking management</p>
          </div>
          <Button onClick={() => setIsFormOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Booking
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Bookings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active (In-House)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.active}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-600">{stats.completed}</div>
            </CardContent>
          </Card>
        </div>

        {/* Calendar Navigation */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={previousWeek}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              
              <div className="flex items-center gap-4">
                <CalendarIcon className="h-5 w-5 text-gray-600" />
                <span className="font-semibold">
                  {dates[0].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  {dates[dates.length - 1].getMonth() !== dates[0].getMonth() && 
                    ` - ${dates[dates.length - 1].toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`}
                </span>
                <Button variant="outline" size="sm" onClick={today}>
                  Today
                </Button>
              </div>

              <Button variant="outline" size="sm" onClick={nextWeek}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Calendar Grid */}
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <div className="min-w-[1000px]">
                {/* Header Row - Dates */}
                <div className="grid grid-cols-[150px_repeat(14,1fr)] border-b bg-gray-50">
                  <div className="p-3 font-semibold border-r">Room</div>
                  {dates.map((date, idx) => {
                    const isToday = isSameDay(date, new Date());
                    return (
                      <div
                        key={idx}
                        className={`p-2 text-center text-sm border-r ${
                          isToday ? 'bg-blue-50 font-bold text-blue-600' : ''
                        }`}
                      >
                        <div className="text-xs text-gray-600">
                          {date.toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div className={isToday ? 'text-blue-600' : ''}>
                          {date.getDate()}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Room Rows */}
                {rooms.length === 0 ? (
                  <div className="p-8 text-center text-gray-600">
                    No rooms available. Add rooms to start managing bookings.
                  </div>
                ) : (
                  rooms.map((room) => (
                    <div key={room.id} className="grid grid-cols-[150px_repeat(14,1fr)] border-b hover:bg-gray-50">
                      {/* Room Info */}
                      <div className="p-3 border-r">
                        <div className="font-semibold">Room {room.number}</div>
                        <div className="text-xs text-gray-600 capitalize">{room.type}</div>
                        <div className="text-xs font-medium text-gray-900">${room.price}/night</div>
                      </div>

                      {/* Date Cells */}
                      {dates.map((date, idx) => {
                        const bookingsForCell = getBookingsForRoomAndDate(room.id, date);
                        const booking = bookingsForCell[0]; // Take first booking
                        const isToday = isSameDay(date, new Date());

                        return (
                          <div
                            key={idx}
                            className={`p-1 border-r text-xs relative min-h-[60px] ${
                              isToday ? 'bg-blue-50/50' : ''
                            }`}
                            onClick={() => {
                              if (booking) {
                                setSelectedBooking(booking);
                                setDetailsOpen(true);
                              }
                            }}
                          >
                            {booking && (
                              <div
                                className={`absolute inset-1 rounded p-1 cursor-pointer hover:opacity-90 transition-opacity ${
                                  booking.status === 'checked_in'
                                    ? 'bg-green-500 text-white'
                                    : booking.status === 'pending'
                                    ? 'bg-yellow-400 text-gray-900'
                                    : 'bg-gray-400 text-white'
                                }`}
                              >
                                <div className="font-medium truncate text-xs">
                                  {booking.guestDetails.name}
                                </div>
                                <div className="text-[10px] opacity-90">
                                  {booking.status === 'checked_in' 
                                    ? '✓ In' 
                                    : booking.status === 'pending'
                                    ? 'Pending'
                                    : 'Checked Out'}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Legend */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-4 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-500 rounded"></div>
                <span>Checked In</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-400 rounded"></div>
                <span>Pending</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gray-400 rounded"></div>
                <span>Checked Out</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-50 border-2 border-blue-400 rounded"></div>
                <span>Today</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialogs */}
      <BookingFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
      />

      {selectedBooking && (
        <BookingDetailsDialog
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
          booking={selectedBooking}
        />
      )}
    </DashboardLayout>
  );
}
