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
import { formatCurrency } from '@/lib/utils';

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
  const { createAccess, updateAccess, checkOut, loading, accessRecords } = usePoolAccess();
  const { pools } = usePools();
  const { bookings } = useBookings();
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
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

  const bookingId = useWatch({ control, name: 'bookingId' });
  const poolId = useWatch({ control, name: 'poolId' });
  const numberOfGuests = useWatch({ control, name: 'numberOfGuests' }) || 1;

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
        // Calculate price: free if has booking, otherwise pricePerPerson * numberOfGuests
        const selectedPool = pools.find(p => p.id === data.poolId);
        const price = data.bookingId 
          ? 0 
          : (selectedPool?.pricePerPerson || 0) * numberOfGuests;
        
        await createAccess({
          ...data,
          hotelId: '',
          checkInTime: new Date(),
          recordedBy: user?.uid || '',
          price: price,
          paid: !!data.bookingId, // Auto-paid if has booking (free)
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

          {selectedPool && (() => {
            // Calculate actual occupancy from active access records
            const activeAccessForPool = accessRecords.filter(
              a => a.poolId === selectedPool.id && !a.checkOutTime
            );
            const actualOccupancy = activeAccessForPool.reduce(
              (sum, a) => sum + (a.numberOfGuests || 0), 0
            );
            return (
              <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded space-y-1">
                <div>Capacity: {actualOccupancy}/{selectedPool.capacity}</div>
                {selectedPool.pricePerPerson !== undefined && selectedPool.pricePerPerson > 0 && (
                  <div>Price per person: {formatCurrency(selectedPool.pricePerPerson)}</div>
                )}
              </div>
            );
          })()}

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

          {/* Price Summary */}
          {!access && selectedPool && poolId && (
            <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
              <div className="text-sm font-semibold text-gray-700 mb-2">Price Summary</div>
              {bookingId ? (
                <div className="text-sm text-green-700">
                  ✓ Free access (Guest has booking)
                </div>
              ) : selectedPool.pricePerPerson && selectedPool.pricePerPerson > 0 ? (
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>Price per person:</span>
                    <span>{formatCurrency(selectedPool.pricePerPerson)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Number of guests:</span>
                    <span>{numberOfGuests}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-base pt-1 border-t border-blue-300">
                    <span>Total:</span>
                    <span className="text-blue-700">{formatCurrency((selectedPool.pricePerPerson || 0) * numberOfGuests)}</span>
                  </div>
                  <div className="text-xs text-gray-600 mt-2">
                    Payment will be processed after check-in
                  </div>
                </div>
              ) : (
                <div className="text-sm text-gray-600">
                  No fee configured for this pool
                </div>
              )}
            </div>
          )}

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
