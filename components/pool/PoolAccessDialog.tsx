'use client';

import { useEffect } from 'react';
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
import { PoolAccess } from '@/types';
import { usePoolAccess } from '@/hooks/usePoolAccess';
import { usePools } from '@/hooks/usePools';
import { useBookings } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const accessSchema = z.object({
  poolId: z.string().min(1, 'Pool is required'),
  bookingId: z.string().optional(),
  guestName: z.string().min(1, 'Guest name is required'),
  guestRoomNumber: z.string().optional(),
  numberOfGuests: z.number().min(1, 'At least 1 guest required'),
  lifeguardOnDuty: z.string().optional(),
});

type AccessFormData = z.infer<typeof accessSchema>;

interface PoolAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  access?: PoolAccess | null;
}

export function PoolAccessDialog({ open, onOpenChange, access }: PoolAccessDialogProps) {
  const { createAccess, updateAccess, checkOut, loading } = usePoolAccess();
  const { pools } = usePools();
  const { bookings } = useBookings();
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<AccessFormData>({
    resolver: zodResolver(accessSchema),
    defaultValues: {
      poolId: '',
      bookingId: '',
      guestName: '',
      guestRoomNumber: '',
      numberOfGuests: 1,
      lifeguardOnDuty: '',
    },
  });

  const bookingId = watch('bookingId');
  const poolId = watch('poolId');

  useEffect(() => {
    if (access) {
      setValue('poolId', access.poolId);
      setValue('bookingId', access.bookingId || '');
      setValue('guestName', access.guestName);
      setValue('guestRoomNumber', access.guestRoomNumber || '');
      setValue('numberOfGuests', access.numberOfGuests);
      setValue('lifeguardOnDuty', access.lifeguardOnDuty || '');
    } else {
      reset();
    }
  }, [access, setValue, reset]);

  useEffect(() => {
    if (bookingId && bookings.length > 0) {
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        setValue('guestName', booking.guestDetails.name);
        setValue('guestRoomNumber', booking.roomId);
      }
    }
  }, [bookingId, bookings, setValue]);

  const onSubmit = async (data: AccessFormData) => {
    try {
      if (access) {
        if (!access.checkOutTime) {
          await checkOut(access.id);
          toast.success('Guest checked out successfully');
        } else {
          await updateAccess(access.id, {
            ...data,
            recordedBy: user?.uid || '',
          });
          toast.success('Access record updated successfully');
        }
      } else {
        await createAccess({
          ...data,
          hotelId: '',
          checkInTime: new Date(),
          recordedBy: user?.uid || '',
        });
        toast.success('Guest checked in successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(access ? 'Failed to update access record' : 'Failed to check in guest');
    }
  };

  const selectedPool = pools.find(p => p.id === poolId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {access ? (access.checkOutTime ? 'Edit Access Record' : 'Check Out Guest') : 'Check In Guest'}
          </DialogTitle>
          <DialogDescription>
            {access 
              ? (access.checkOutTime ? 'Update access record' : 'Check out guest from pool')
              : 'Record guest access to the pool'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="poolId">Pool *</Label>
            <Select value={poolId} onValueChange={(value) => setValue('poolId', value)} disabled={!!access}>
              <SelectTrigger>
                <SelectValue placeholder="Select pool" />
              </SelectTrigger>
              <SelectContent>
                {pools.map((pool) => (
                  <SelectItem key={pool.id} value={pool.id}>
                    {pool.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.poolId && (
              <p className="text-sm text-red-500">{errors.poolId.message}</p>
            )}
          </div>

          {selectedPool && (
            <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
              Capacity: {selectedPool.currentOccupancy}/{selectedPool.capacity}
            </div>
          )}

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
              placeholder="Guest name"
              {...register('guestName')}
              disabled={loading || !!bookingId}
            />
            {errors.guestName && (
              <p className="text-sm text-red-500">{errors.guestName.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="guestRoomNumber">Room Number</Label>
            <Input
              id="guestRoomNumber"
              placeholder="Room number"
              {...register('guestRoomNumber')}
              disabled={loading || !!bookingId}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="numberOfGuests">Number of Guests *</Label>
            <Input
              id="numberOfGuests"
              type="number"
              min="1"
              placeholder="1"
              {...register('numberOfGuests', { valueAsNumber: true })}
              disabled={loading}
            />
            {errors.numberOfGuests && (
              <p className="text-sm text-red-500">{errors.numberOfGuests.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="lifeguardOnDuty">Lifeguard on Duty (Staff ID)</Label>
            <Input
              id="lifeguardOnDuty"
              placeholder="Staff ID"
              {...register('lifeguardOnDuty')}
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
              {access 
                ? (access.checkOutTime ? 'Update' : 'Check Out')
                : 'Check In'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
