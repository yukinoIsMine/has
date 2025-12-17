'use client';

import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RestaurantReservation, ReservationStatus } from '@/types';
import { useRestaurantReservations } from '@/hooks/useRestaurantReservations';
import { useRestaurantTables } from '@/hooks/useRestaurantTables';
import { useBookings } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const reservationSchema = z.object({
  bookingId: z.string().optional(),
  guestName: z.string().min(1, 'Guest name is required'),
  guestPhone: z.string().min(1, 'Phone number is required'),
  guestEmail: z.string().email().optional().or(z.literal('')),
  guestRoomNumber: z.string().optional(),
  numberOfGuests: z.number().min(1, 'At least 1 guest required'),
  reservationDate: z.string().min(1, 'Date is required'),
  reservationTime: z.string().min(1, 'Time is required'),
  tableId: z.string().optional(),
  specialRequests: z.string().optional(),
});

type ReservationFormData = z.infer<typeof reservationSchema>;

interface ReservationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservation?: RestaurantReservation | null;
}

export function ReservationFormDialog({ open, onOpenChange, reservation }: ReservationFormDialogProps) {
  const { createReservation, updateReservation, loading } = useRestaurantReservations();
  const { tables, updateTable } = useRestaurantTables();
  const { bookings } = useBookings();
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<ReservationFormData>({
    resolver: zodResolver(reservationSchema),
    defaultValues: {
      bookingId: '',
      guestName: '',
      guestPhone: '',
      guestEmail: '',
      guestRoomNumber: '',
      numberOfGuests: 2,
      reservationDate: new Date().toISOString().split('T')[0],
      reservationTime: '19:00',
      tableId: '',
      specialRequests: '',
    },
  });

  const bookingId = useWatch({ control, name: 'bookingId' });
  const tableId = useWatch({ control, name: 'tableId' });
  const numberOfGuests = useWatch({ control, name: 'numberOfGuests' });

  useEffect(() => {
    if (reservation) {
      setValue('bookingId', reservation.bookingId || '');
      setValue('guestName', reservation.guestName);
      setValue('guestPhone', reservation.guestPhone);
      setValue('guestEmail', reservation.guestEmail || '');
      setValue('guestRoomNumber', reservation.guestRoomNumber || '');
      setValue('numberOfGuests', reservation.numberOfGuests);
      setValue('reservationDate', new Date(reservation.reservationDate).toISOString().split('T')[0]);
      setValue('reservationTime', new Date(reservation.reservationTime).toTimeString().slice(0, 5));
      setValue('tableId', reservation.tableId || '');
      setValue('specialRequests', reservation.specialRequests || '');
    } else {
      reset();
    }
  }, [reservation, setValue, reset]);

  useEffect(() => {
    if (bookingId && bookings.length > 0) {
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        setValue('guestName', booking.guestDetails.name);
        setValue('guestPhone', booking.guestDetails.phone || '');
        setValue('guestEmail', booking.guestDetails.email || '');
        setValue('guestRoomNumber', booking.roomId);
      }
    }
  }, [bookingId, bookings, setValue]);

  const availableTables = tables.filter(t => 
    t.status === 'available' && 
    (!tableId || t.id === tableId) &&
    t.capacity >= (numberOfGuests || 1)
  );

  const onSubmit = async (data: ReservationFormData) => {
    try {
      const reservationDate = new Date(data.reservationDate);
      const [hours, minutes] = data.reservationTime.split(':');
      reservationDate.setHours(parseInt(hours), parseInt(minutes));

      const reservationData = {
        ...data,
        hotelId: '',
        reservationDate,
        reservationTime: reservationDate,
        status: 'pending' as ReservationStatus,
        confirmed: false,
        createdBy: user?.uid || '',
        tableId: data.tableId || undefined,
        tableNumber: data.tableId ? tables.find(t => t.id === data.tableId)?.tableNumber : undefined,
      };

      if (reservation) {
        // Handle table status updates when updating a reservation
        const oldTableId = reservation.tableId;
        const newTableId = data.tableId || undefined;

        // If table changed or was removed, update old table to available
        if (oldTableId && oldTableId !== newTableId) {
          await updateTable(oldTableId, {
            status: 'available',
            currentReservationId: undefined,
          });
        }

        await updateReservation(reservation.id, reservationData);

        // If new table is assigned, update it to reserved
        if (newTableId && newTableId !== oldTableId) {
          await updateTable(newTableId, {
            status: 'reserved',
            currentReservationId: reservation.id,
          });
        }

        toast.success('Reservation updated successfully');
      } else {
        // Create new reservation
        const reservationId = await createReservation(reservationData);

        // If table is assigned, update it to reserved
        if (data.tableId) {
          await updateTable(data.tableId, {
            status: 'reserved',
            currentReservationId: reservationId,
          });
        }

        toast.success('Reservation created successfully');
      }
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error('Reservation error:', error);
      toast.error(reservation ? 'Failed to update reservation' : 'Failed to create reservation');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{reservation ? 'Edit Reservation' : 'New Reservation'}</DialogTitle>
          <DialogDescription>
            {reservation ? 'Update reservation details' : 'Create a new restaurant reservation'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bookingId">Booking (Optional)</Label>
            <Select value={bookingId || 'none'} onValueChange={(value) => setValue('bookingId', value === 'none' ? undefined : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select booking" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Booking</SelectItem>
                {bookings.filter(b => b.status === 'checked_in').map((booking) => (
                  <SelectItem key={booking.id} value={booking.id}>
                    {booking.guestDetails.name} - Room {booking.roomId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="guestName">Guest Name *</Label>
            <Input
              id="guestName"
              {...register('guestName')}
              disabled={loading || !!bookingId}
            />
            {errors.guestName && (
              <p className="text-sm text-red-500">{errors.guestName.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="guestPhone">Phone *</Label>
              <Input
                id="guestPhone"
                {...register('guestPhone')}
                disabled={loading || !!bookingId}
              />
              {errors.guestPhone && (
                <p className="text-sm text-red-500">{errors.guestPhone.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestEmail">Email</Label>
              <Input
                id="guestEmail"
                type="email"
                {...register('guestEmail')}
                disabled={loading || !!bookingId}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="guestRoomNumber">Room Number</Label>
            <Input
              id="guestRoomNumber"
              {...register('guestRoomNumber')}
              disabled={loading || !!bookingId}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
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
              <Label htmlFor="tableId">Table (Optional)</Label>
              <Select value={tableId || 'none'} onValueChange={(value) => setValue('tableId', value === 'none' ? undefined : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select table" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Table Assigned</SelectItem>
                  {availableTables.map((table) => (
                    <SelectItem key={table.id} value={table.id}>
                      {table.tableNumber} (Capacity: {table.capacity})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="reservationDate">Date *</Label>
              <Input
                id="reservationDate"
                type="date"
                {...register('reservationDate')}
                disabled={loading}
              />
              {errors.reservationDate && (
                <p className="text-sm text-red-500">{errors.reservationDate.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reservationTime">Time *</Label>
              <Input
                id="reservationTime"
                type="time"
                {...register('reservationTime')}
                disabled={loading}
              />
              {errors.reservationTime && (
                <p className="text-sm text-red-500">{errors.reservationTime.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="specialRequests">Special Requests</Label>
            <Textarea
              id="specialRequests"
              rows={3}
              placeholder="Dietary restrictions, occasion, etc."
              {...register('specialRequests')}
              disabled={loading}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {reservation ? 'Update Reservation' : 'Create Reservation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
