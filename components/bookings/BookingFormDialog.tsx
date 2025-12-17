'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Booking, BookingType, BookingStatus } from '@/types';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const bookingSchema = z.object({
  bookingType: z.enum(['nightly', 'hourly']),
  roomId: z.string().min(1, 'Please select a room'),
  guestName: z.string().min(2, 'Guest name is required'),
  guestEmail: z.string().refine(
    (email) => !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    { message: 'Valid email is required' }
  ).optional(),
  guestPhone: z.string().optional(),
  guestIdNumber: z.string().min(1, 'ID number is required'),
  guestAddress: z.string().optional(),
  guestNationality: z.string().optional(),
  checkIn: z.string().min(1, 'Check-in date/time is required'),
  checkOut: z.string().min(1, 'Check-out date/time is required'),
  numberOfGuests: z.number().min(1, 'At least 1 guest required'),
  totalAmount: z.number().min(0, 'Amount must be positive'),
});

type BookingFormData = z.infer<typeof bookingSchema>;

interface BookingFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking?: Booking | null;
}

export function BookingFormDialog({ open, onOpenChange, booking }: BookingFormDialogProps) {
  const { createBooking, updateBooking, loading } = useBookings();
  const { rooms, updateRoomStatus } = useRooms();
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [bookingType, setBookingType] = useState<BookingType>('nightly');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<BookingFormData>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      bookingType: 'nightly',
      roomId: '',
      guestName: '',
      guestEmail: '',
      guestPhone: '',
      guestIdNumber: '',
      guestAddress: '',
      guestNationality: '',
      checkIn: '',
      checkOut: '',
      numberOfGuests: 1,
      totalAmount: 0,
    },
  });

  const checkInDate = watch('checkIn');
  const checkOutDate = watch('checkOut');

  // Calculate total amount when dates or room changes
  useEffect(() => {
    if (checkInDate && checkOutDate && selectedRoomId) {
      const room = rooms.find(r => r.id === selectedRoomId);
      if (room) {
        const checkIn = new Date(checkInDate);
        const checkOut = new Date(checkOutDate);
        
        if (bookingType === 'nightly') {
          const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
          if (nights > 0) {
            setValue('totalAmount', room.price * nights);
          }
        } else {
          // Hourly booking
          const hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
          if (hours > 0) {
            setValue('totalAmount', room.hourlyRate * hours);
          }
        }
      }
    }
  }, [checkInDate, checkOutDate, selectedRoomId, bookingType, rooms, setValue]);

  useEffect(() => {
    if (booking) {
      const type = booking.bookingType || 'nightly';
      setValue('bookingType', type);
      setBookingType(type);
      setValue('roomId', booking.roomId);
      setSelectedRoomId(booking.roomId);
      setValue('guestName', booking.guestDetails.name);
      setValue('guestEmail', booking.guestDetails.email || '');
      setValue('guestPhone', booking.guestDetails.phone || '');
      setValue('guestIdNumber', booking.guestDetails.idNumber);
      setValue('guestAddress', booking.guestDetails.address || '');
      setValue('guestNationality', booking.guestDetails.nationality || '');
      
      if (type === 'nightly') {
        setValue('checkIn', booking.checkIn.toISOString().split('T')[0]);
        setValue('checkOut', booking.checkOut.toISOString().split('T')[0]);
      } else {
        // For hourly bookings, include time
        setValue('checkIn', booking.checkIn.toISOString().slice(0, 16));
        setValue('checkOut', booking.checkOut.toISOString().slice(0, 16));
      }
      
      setValue('numberOfGuests', booking.numberOfGuests);
      setValue('totalAmount', booking.totalAmount);
    } else {
      reset();
      setSelectedRoomId('');
      setBookingType('nightly');
    }
  }, [booking, setValue, reset]);

  const onSubmit = async (data: BookingFormData, action: 'create' | 'check_in' = 'create') => {
    setIsSubmitting(true);
    try {
      const bookingData = {
        bookingType: data.bookingType,
        roomId: data.roomId,
        hotelId: '', // Will be set by hook
        guestDetails: {
          name: data.guestName,
          email: data.guestEmail || undefined,
          phone: data.guestPhone || undefined,
          idNumber: data.guestIdNumber,
          address: data.guestAddress || undefined,
          nationality: data.guestNationality || undefined,
        },
        checkIn: new Date(data.checkIn),
        checkOut: new Date(data.checkOut),
        numberOfGuests: data.numberOfGuests,
        totalAmount: data.totalAmount,
        paidAmount: 0,
        balance: data.totalAmount,
        status: (booking ? booking.status : (action === 'check_in' ? 'checked_in' : 'pending')) as BookingStatus,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (booking) {
        await updateBooking(booking.id, bookingData);
        toast.success('Booking updated successfully');
      } else {
        await createBooking(bookingData);
        
        // If checking in immediately, update room status to occupied
        if (action === 'check_in') {
          await updateRoomStatus(data.roomId, 'occupied');
          toast.success('Guest checked in successfully! Room marked as occupied.');
        } else {
          toast.success('Booking created successfully');
        }
      }
      
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error('Booking error:', error);
      if (booking) {
        toast.error('Failed to update booking');
      } else {
        toast.error(action === 'check_in' ? 'Failed to check in guest' : 'Failed to create booking');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{booking ? 'Edit Booking' : 'Create New Booking'}</DialogTitle>
          <DialogDescription>
            {booking ? 'Update booking information' : 'Enter guest and booking details'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((data) => onSubmit(data, 'create'))} className="space-y-4">
          {/* Booking Type Selection */}
          <div className="space-y-2">
            <Label>Booking Type *</Label>
            <RadioGroup
              value={bookingType}
              onValueChange={(value: BookingType) => {
                setBookingType(value);
                setValue('bookingType', value);
                // Reset dates when switching types
                setValue('checkIn', '');
                setValue('checkOut', '');
                setValue('totalAmount', 0);
              }}
              className="flex space-x-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="nightly" id="nightly" />
                <Label htmlFor="nightly" className="font-normal cursor-pointer">
                  Nightly Booking
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="hourly" id="hourly" />
                <Label htmlFor="hourly" className="font-normal cursor-pointer">
                  Hourly Booking
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Room Selection */}
          <div className="space-y-2">
            <Label htmlFor="roomId">Room *</Label>
            <Select 
              value={selectedRoomId} 
              onValueChange={(value) => {
                setSelectedRoomId(value);
                setValue('roomId', value);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a room" />
              </SelectTrigger>
              <SelectContent>
                {rooms.filter(r => r.status === 'available' || booking?.roomId === r.id).map(room => (
                  <SelectItem key={room.id} value={room.id}>
                    Room {room.number} - {room.type} (
                    {bookingType === 'nightly' 
                      ? `${formatCurrency(room.price)}/night` 
                      : `${formatCurrency(room.hourlyRate || 0)}/hour`}
                    )
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.roomId && (
              <p className="text-sm text-red-500">{errors.roomId.message}</p>
            )}
          </div>

          {/* Guest Details */}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="guestName">Guest Name *</Label>
              <Input
                id="guestName"
                placeholder="John Doe"
                {...register('guestName')}
                disabled={loading}
              />
              {errors.guestName && (
                <p className="text-sm text-red-500">{errors.guestName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestEmail">Email</Label>
              <Input
                id="guestEmail"
                type="email"
                placeholder="john@example.com (optional)"
                {...register('guestEmail')}
                disabled={loading}
              />
              {errors.guestEmail && (
                <p className="text-sm text-red-500">{errors.guestEmail.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestPhone">Phone</Label>
              <Input
                id="guestPhone"
                placeholder="+1234567890 (optional)"
                {...register('guestPhone')}
                disabled={loading}
              />
              {errors.guestPhone && (
                <p className="text-sm text-red-500">{errors.guestPhone.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestIdNumber">ID/Passport Number *</Label>
              <Input
                id="guestIdNumber"
                placeholder="ABC123456"
                {...register('guestIdNumber')}
                disabled={loading}
              />
              {errors.guestIdNumber && (
                <p className="text-sm text-red-500">{errors.guestIdNumber.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestNationality">Nationality</Label>
              <Input
                id="guestNationality"
                placeholder="American (optional)"
                {...register('guestNationality')}
                disabled={loading}
              />
              {errors.guestNationality && (
                <p className="text-sm text-red-500">{errors.guestNationality.message}</p>
              )}
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="guestAddress">Address</Label>
              <Input
                id="guestAddress"
                placeholder="123 Main St, City, Country (optional)"
                {...register('guestAddress')}
                disabled={loading}
              />
              {errors.guestAddress && (
                <p className="text-sm text-red-500">{errors.guestAddress.message}</p>
              )}
            </div>
          </div>

          {/* Booking Details */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="checkIn">
                {bookingType === 'nightly' ? 'Check-In Date *' : 'Check-In Date & Time *'}
              </Label>
              <Input
                id="checkIn"
                type={bookingType === 'nightly' ? 'date' : 'datetime-local'}
                {...register('checkIn')}
                disabled={loading}
              />
              {errors.checkIn && (
                <p className="text-sm text-red-500">{errors.checkIn.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="checkOut">
                {bookingType === 'nightly' ? 'Check-Out Date *' : 'Check-Out Date & Time *'}
              </Label>
              <Input
                id="checkOut"
                type={bookingType === 'nightly' ? 'date' : 'datetime-local'}
                {...register('checkOut')}
                disabled={loading}
              />
              {errors.checkOut && (
                <p className="text-sm text-red-500">{errors.checkOut.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="numberOfGuests">Number of Guests *</Label>
              <Input
                id="numberOfGuests"
                type="number"
                min="1"
                {...register('numberOfGuests', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.numberOfGuests && (
                <p className="text-sm text-red-500">{errors.numberOfGuests.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalAmount">Total Amount *</Label>
              <Input
                id="totalAmount"
                type="number"
                step="0.01"
                {...register('totalAmount', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.totalAmount && (
                <p className="text-sm text-red-500">{errors.totalAmount.message}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading || isSubmitting}
            >
              Cancel
            </Button>
            {!booking && (
              <Button 
                type="button"
                variant="secondary"
                onClick={handleSubmit((data) => onSubmit(data, 'create'))}
                disabled={loading || isSubmitting}
              >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Booking
              </Button>
            )}
            <Button 
              type="button"
              onClick={handleSubmit((data) => onSubmit(data, booking ? 'create' : 'check_in'))}
              disabled={loading || isSubmitting}
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {booking ? 'Update Booking' : 'Create & Check In Now'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
