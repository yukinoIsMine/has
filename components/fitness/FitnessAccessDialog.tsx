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
import { FitnessAccess, FitnessAccessType } from '@/types';
import { useFitnessAccess } from '@/hooks/useFitnessAccess';
import { useFitnessEquipment } from '@/hooks/useFitnessEquipment';
import { useBookings } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const accessSchema = z.object({
  bookingId: z.string().optional(),
  guestName: z.string().min(1, 'Guest name is required'),
  guestRoomNumber: z.string().optional(),
  accessType: z.enum(['complimentary', 'paid', 'membership']),
  equipmentUsed: z.array(z.string()).optional(),
});

type AccessFormData = z.infer<typeof accessSchema>;

interface FitnessAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  access?: FitnessAccess | null;
}

export function FitnessAccessDialog({ open, onOpenChange, access }: FitnessAccessDialogProps) {
  const { createAccess, updateAccess, checkOut, loading } = useFitnessAccess();
  const { equipment } = useFitnessEquipment();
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
      bookingId: '',
      guestName: '',
      guestRoomNumber: '',
      accessType: 'complimentary',
      equipmentUsed: [],
    },
  });

  const bookingId = watch('bookingId');
  const accessType = watch('accessType');

  useEffect(() => {
    if (access) {
      setValue('bookingId', access.bookingId || '');
      setValue('guestName', access.guestName);
      setValue('guestRoomNumber', access.guestRoomNumber || '');
      setValue('accessType', access.accessType);
      setValue('equipmentUsed', access.equipmentUsed || []);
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
          // Check out
          await checkOut(access.id);
          toast.success('Guest checked out successfully');
        } else {
          // Update
          await updateAccess(access.id, {
            ...data,
            recordedBy: user?.uid || '',
          });
          toast.success('Access record updated successfully');
        }
      } else {
        // Check in
        await createAccess({
          ...data,
          hotelId: '', // Will be set by hook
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

  const availableEquipment = equipment.filter(eq => eq.status === 'available');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {access ? (access.checkOutTime ? 'Edit Access Record' : 'Check Out Guest') : 'Check In Guest'}
          </DialogTitle>
          <DialogDescription>
            {access 
              ? (access.checkOutTime ? 'Update access record' : 'Check out guest from fitness center')
              : 'Record guest access to the fitness center'}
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
            <Label htmlFor="accessType">Access Type *</Label>
            <Select value={accessType} onValueChange={(value) => setValue('accessType', value as FitnessAccessType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select access type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="complimentary">Complimentary</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="membership">Membership</SelectItem>
              </SelectContent>
            </Select>
            {errors.accessType && (
              <p className="text-sm text-red-500">{errors.accessType.message}</p>
            )}
          </div>

          {!access?.checkOutTime && (
            <div className="space-y-2">
              <Label>Equipment Used (Optional)</Label>
              <div className="space-y-2 max-h-40 overflow-y-auto border rounded-md p-2">
                {availableEquipment.length === 0 ? (
                  <p className="text-sm text-gray-500">No available equipment</p>
                ) : (
                  availableEquipment.map((eq) => {
                    const equipmentUsed = watch('equipmentUsed') || [];
                    const isSelected = equipmentUsed.includes(eq.id);
                    return (
                      <label key={eq.id} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            const current = equipmentUsed;
                            if (e.target.checked) {
                              setValue('equipmentUsed', [...current, eq.id]);
                            } else {
                              setValue('equipmentUsed', current.filter(id => id !== eq.id));
                            }
                          }}
                          className="rounded"
                        />
                        <span className="text-sm">{eq.name}</span>
                      </label>
                    );
                  })
                )}
              </div>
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
