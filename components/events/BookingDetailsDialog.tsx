'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EventBooking, EventStatus } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Edit, Trash2, X, Calendar, Clock, Users, MapPin, Mail, Phone, DollarSign } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEventBookings } from '@/hooks/useEventBookings';
import { toast } from 'sonner';
import { useState } from 'react';

interface BookingDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: EventBooking | null;
  onEdit?: (booking: EventBooking) => void;
  onDelete?: (bookingId: string) => void;
}

const statusColors: Record<EventStatus, string> = {
  inquiry: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
  in_progress: 'bg-purple-100 text-purple-800 border-purple-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-red-100 text-red-800 border-red-200',
};

export function BookingDetailsDialog({
  open,
  onOpenChange,
  booking,
  onEdit,
  onDelete,
}: BookingDetailsDialogProps) {
  const { updateBookingStatus, loading } = useEventBookings();
  const [statusChanging, setStatusChanging] = useState(false);

  if (!booking) return null;

  const handleStatusChange = async (newStatus: EventStatus) => {
    if (newStatus === booking.status) return;
    
    setStatusChanging(true);
    try {
      await updateBookingStatus(booking.id, newStatus);
      toast.success(`Booking status updated to ${newStatus}`);
    } catch (error) {
      toast.error('Failed to update status');
    } finally {
      setStatusChanging(false);
    }
  };

  const formatDateTime = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const balance = booking.totalCost - (booking.depositPaid || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-2xl">{booking.eventName}</DialogTitle>
              <DialogDescription className="mt-2">
                Event booking details and information
              </DialogDescription>
            </div>
            <Badge className={statusColors[booking.status]}>
              {booking.status.replace('_', ' ').toUpperCase()}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Event Information */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm text-gray-600">Event Date</p>
                  <p className="font-medium">{formatDateTime(booking.eventDate)}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm text-gray-600">Time</p>
                  <p className="font-medium">
                    {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm text-gray-600">Venue</p>
                  <p className="font-medium">{booking.venueName}</p>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Users className="h-5 w-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm text-gray-600">Number of Attendees</p>
                  <p className="font-medium">{booking.numberOfAttendees}</p>
                </div>
              </div>
              {booking.setupType && (
                <div>
                  <p className="text-sm text-gray-600">Setup Type</p>
                  <p className="font-medium capitalize">{booking.setupType.replace('_', ' ')}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600">Catering</p>
                <Badge variant={booking.cateringRequired ? 'default' : 'secondary'}>
                  {booking.cateringRequired ? 'Required' : 'Not Required'}
                </Badge>
              </div>
            </div>
          </div>

          {/* Organizer Information */}
          <div className="border-t pt-4">
            <h3 className="font-semibold mb-3">Organizer Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Name</p>
                <p className="font-medium">{booking.organizerName}</p>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-gray-400 mt-1" />
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-medium">{booking.organizerEmail}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 text-gray-400 mt-1" />
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="font-medium">{booking.organizerPhone}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Financial Information */}
          <div className="border-t pt-4">
            <h3 className="font-semibold mb-3">Financial Information</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-gray-600">Total Cost</p>
                <p className="text-lg font-bold text-green-600">{formatCurrency(booking.totalCost)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Deposit Paid</p>
                <p className="text-lg font-semibold">{formatCurrency(booking.depositPaid || 0)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Balance</p>
                <p className={`text-lg font-semibold ${balance > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                  {formatCurrency(balance)}
                </p>
              </div>
            </div>
          </div>

          {/* Additional Details */}
          {(booking.cateringDetails || booking.specialRequirements) && (
            <div className="border-t pt-4">
              <h3 className="font-semibold mb-3">Additional Details</h3>
              {booking.cateringDetails && (
                <div className="mb-3">
                  <p className="text-sm text-gray-600 mb-1">Catering Details</p>
                  <p className="text-sm bg-gray-50 p-3 rounded-md">{booking.cateringDetails}</p>
                </div>
              )}
              {booking.specialRequirements && (
                <div>
                  <p className="text-sm text-gray-600 mb-1">Special Requirements</p>
                  <p className="text-sm bg-gray-50 p-3 rounded-md">{booking.specialRequirements}</p>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="border-t pt-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium">Status:</label>
              <Select
                value={booking.status}
                onValueChange={(value) => handleStatusChange(value as EventStatus)}
                disabled={statusChanging || loading}
              >
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inquiry">Inquiry</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              {onEdit && (
                <Button
                  variant="outline"
                  onClick={() => {
                    onEdit(booking);
                    onOpenChange(false);
                  }}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              )}
              {onDelete && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    onDelete(booking.id);
                    onOpenChange(false);
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4 mr-2" />
                Close
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
