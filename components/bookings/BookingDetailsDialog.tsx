'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  User, 
  Mail, 
  Phone, 
  MapPin, 
  CreditCard, 
  Calendar,
  Clock,
  Users,
  DollarSign,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { Booking } from '@/types';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { useOrders } from '@/hooks/useOrders';
import { useSpaAppointments } from '@/hooks/useSpaAppointments';
import { useConciergeRequests } from '@/hooks/useConciergeRequests';
import { useLaundryServices } from '@/hooks/useLaundryServices';
import { useRoomServiceOrders } from '@/hooks/useRoomServiceOrders';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { useState, useMemo } from 'react';
import { Loader2 } from 'lucide-react';

interface BookingDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: Booking;
}

export function BookingDetailsDialog({ open, onOpenChange, booking }: BookingDetailsDialogProps) {
  const { checkIn, checkOut, cancelBooking } = useBookings();
  const { rooms, updateRoomStatus } = useRooms();
  const { orders } = useOrders();
  const { appointments: spaAppointments } = useSpaAppointments();
  const { requests: conciergeRequests } = useConciergeRequests();
  const { services: laundryServices } = useLaundryServices();
  const { orders: roomServiceOrders } = useRoomServiceOrders();
  const [loading, setLoading] = useState(false);

  const room = rooms.find(r => r.id === booking.roomId);

  const handleCheckIn = async () => {
    setLoading(true);
    try {
      await checkIn(booking.id);
      if (room) {
        await updateRoomStatus(room.id, 'occupied');
      }
      toast.success('Guest checked in successfully');
      onOpenChange(false);
    } catch {
      toast.error('Failed to check in');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setLoading(true);
    try {
      await checkOut(booking.id);
      if (room) {
        await updateRoomStatus(room.id, 'dirty');
      }
      toast.success('Guest checked out successfully. Room marked as dirty.');
      onOpenChange(false);
    } catch {
      toast.error('Failed to check out');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel this booking?')) return;
    
    setLoading(true);
    try {
      await cancelBooking(booking.id);
      toast.success('Booking cancelled');
      onOpenChange(false);
    } catch {
      toast.error('Failed to cancel booking');
    } finally {
      setLoading(false);
    }
  };

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    checked_in: 'bg-green-100 text-green-800 border-green-200',
    checked_out: 'bg-gray-100 text-gray-800 border-gray-200',
    cancelled: 'bg-red-100 text-red-800 border-red-200',
  };

  const bookingType = booking.bookingType || 'nightly';
  const isHourly = bookingType === 'hourly';

  const duration = isHourly
    ? (booking.checkOut.getTime() - booking.checkIn.getTime()) / (1000 * 60 * 60)
    : Math.ceil((booking.checkOut.getTime() - booking.checkIn.getTime()) / (1000 * 60 * 60 * 24));

  // Calculate actual subtotal from base room charge + all services charged to room
  const calculatedSubtotal = useMemo(() => {
    // Calculate base room charge from room price and dates (not from booking.totalAmount which may include services)
    let baseRoomCharge = 0;
    if (room) {
      if (isHourly) {
        const hours = (booking.checkOut.getTime() - booking.checkIn.getTime()) / (1000 * 60 * 60);
        baseRoomCharge = (room.hourlyRate || 0) * hours;
      } else {
        const nights = Math.ceil((booking.checkOut.getTime() - booking.checkIn.getTime()) / (1000 * 60 * 60 * 24));
        baseRoomCharge = room.price * nights;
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
    
    // Total = base room charge + all services charged to room
    return baseRoomCharge + fbCharges + roomServiceCharges + spaCharges + conciergeCharges + laundryCharges;
  }, [booking, room, isHourly, orders, roomServiceOrders, spaAppointments, conciergeRequests, laundryServices]);

  // Calculate balance based on calculated subtotal
  const calculatedBalance = calculatedSubtotal - booking.paidAmount;

  const formatDateTime = (date: Date) => {
    if (isHourly) {
      return date.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div>
              <DialogTitle className="text-2xl">Booking Details</DialogTitle>
              <DialogDescription>
                Booking ID: {booking.id.substring(0, 8)}...
              </DialogDescription>
            </div>
            <div className="flex gap-2">
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                {isHourly ? 'Hourly' : 'Nightly'}
              </Badge>
              <Badge className={statusColors[booking.status]} variant="outline">
                {booking.status.replace('_', ' ')}
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Guest Information */}
          <div>
            <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
              <User className="h-5 w-5" />
              Guest Information
            </h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-3">
                <User className="h-4 w-4 text-gray-600" />
                <div>
                  <p className="text-sm text-gray-600">Name</p>
                  <p className="font-medium">{booking.guestDetails.name}</p>
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Email</p>
                    <p className="font-medium text-sm">{booking.guestDetails.email || '-'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="font-medium text-sm">{booking.guestDetails.phone || '-'}</p>
                  </div>
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <CreditCard className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">ID Number</p>
                    <p className="font-medium text-sm">{booking.guestDetails.idNumber}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Nationality</p>
                    <p className="font-medium text-sm">{booking.guestDetails.nationality || '-'}</p>
                  </div>
                </div>
              </div>
              <Separator />
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-gray-600" />
                <div>
                  <p className="text-sm text-gray-600">Address</p>
                  <p className="font-medium text-sm">{booking.guestDetails.address || '-'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Booking Details */}
          <div>
            <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Booking Details
            </h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Check-In</p>
                    <p className="font-medium text-sm">{formatDateTime(booking.checkIn)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Check-Out</p>
                    <p className="font-medium text-sm">{formatDateTime(booking.checkOut)}</p>
                  </div>
                </div>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Users className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">Number of Guests</p>
                    <p className="font-medium">{booking.numberOfGuests}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="h-4 w-4 text-gray-600" />
                  <div>
                    <p className="text-sm text-gray-600">
                      {isHourly ? 'Duration (Hours)' : 'Number of Nights'}
                    </p>
                    <p className="font-medium">
                      {isHourly ? `${duration.toFixed(1)} hours` : `${duration} nights`}
                    </p>
                  </div>
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-sm text-gray-600 mb-1">Room</p>
                {room && (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Room {room.number}</p>
                      <p className="text-sm text-gray-600 capitalize">{room.type}</p>
                    </div>
                    <p className="font-bold text-lg">
                      {isHourly 
                        ? `${formatCurrency(room.hourlyRate || 0)}/hour`
                        : `${formatCurrency(room.price)}/night`
                      }
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Financial Summary */}
          <div>
            <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Financial Summary
            </h3>
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">{formatCurrency(calculatedSubtotal)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Paid Amount</span>
                <span className="font-medium text-green-600">{formatCurrency(booking.paidAmount)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center text-lg">
                <span className="font-semibold">Balance Due</span>
                <span className="font-bold text-blue-600">{formatCurrency(calculatedBalance)}</span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          {booking.status === 'pending' && (
            <>
              <Button 
                variant="outline" 
                onClick={handleCancel}
                disabled={loading}
                className="text-red-600"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Cancel Booking
              </Button>
              <Button onClick={handleCheckIn} disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                Check In
              </Button>
            </>
          )}
          {booking.status === 'checked_in' && (
            <Button onClick={handleCheckOut} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
              Check Out
            </Button>
          )}
          {booking.status === 'checked_out' && (
            <div className="text-sm text-gray-600">
              This booking has been completed
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
