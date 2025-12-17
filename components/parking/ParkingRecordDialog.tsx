'use client';

import { useEffect, useMemo } from 'react';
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
import { ParkingRecord, ParkingType } from '@/types';
import { useParkingRecords } from '@/hooks/useParkingRecords';
import { useParkingSpaces } from '@/hooks/useParkingSpaces';
import { useBookings } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const recordSchema = z.object({
  bookingId: z.string().optional(),
  guestName: z.string().min(1, 'Guest name is required'),
  licensePlate: z.string().min(1, 'License plate is required'),
  vehicleMake: z.string().optional(),
  vehicleModel: z.string().optional(),
  parkingType: z.enum(['valet', 'self_park']),
  spaceId: z.string().optional(),
  roomNumber: z.string().optional(),
  notes: z.string().optional(),
});

type RecordFormData = z.infer<typeof recordSchema>;

interface ParkingRecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: ParkingRecord | null;
}

export function ParkingRecordDialog({ open, onOpenChange, record }: ParkingRecordDialogProps) {
  const { createRecord, updateRecord, loading } = useParkingRecords();
  const { spaces, updateSpace } = useParkingSpaces();
  const { bookings } = useBookings();
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<RecordFormData>({
    resolver: zodResolver(recordSchema),
    defaultValues: {
      bookingId: '',
      guestName: '',
      licensePlate: '',
      vehicleMake: '',
      vehicleModel: '',
      parkingType: 'self_park',
      spaceId: '',
      roomNumber: '',
      notes: '',
    },
  });

  const bookingId = useWatch({ control, name: 'bookingId' });
  const spaceId = useWatch({ control, name: 'spaceId' });
  const parkingType = useWatch({ control, name: 'parkingType' });

  const availableSpaces = useMemo(() => {
    return spaces.filter(s => 
      s.status === 'available' && 
      s.type === parkingType &&
      (!record || s.id === record.spaceId)
    );
  }, [spaces, parkingType, record]);

  useEffect(() => {
    if (record) {
      setValue('bookingId', record.bookingId || '');
      setValue('guestName', record.guestName);
      setValue('licensePlate', record.licensePlate);
      setValue('vehicleMake', record.vehicleMake || '');
      setValue('vehicleModel', record.vehicleModel || '');
      setValue('parkingType', record.parkingType);
      setValue('spaceId', record.spaceId || '');
      setValue('roomNumber', record.roomNumber || '');
      setValue('notes', record.notes || '');
    } else {
      reset();
    }
  }, [record, setValue, reset]);

  useEffect(() => {
    if (bookingId && bookings.length > 0) {
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        setValue('guestName', booking.guestDetails.name);
        setValue('roomNumber', booking.roomId);
      }
    }
  }, [bookingId, bookings, setValue]);

  const onSubmit = async (data: RecordFormData) => {
    try {
      if (record) {
        // Check-out logic
        if (!record.exitTime) {
          const exitTime = new Date();
          
          // Only update exitTime and totalFee during check-out
          await updateRecord(record.id, {
            exitTime,
            totalFee: 0, // No charge for parking
          });

          // Update space status if spaceId exists
          if (record.spaceId) {
            const space = spaces.find(s => s.id === record.spaceId);
            if (space) {
              await updateSpace(space.id, {
                status: 'available',
                currentVehicleId: undefined,
              });
            }
          }

          toast.success('Vehicle checked out successfully');
        } else {
          // Edit existing record (already checked out)
          // Clean up empty strings and only update fields that have values
          const updateData: Partial<ParkingRecord> = {
            guestName: data.guestName,
            licensePlate: data.licensePlate,
            parkingType: data.parkingType,
            createdBy: user?.uid || record.createdBy,
          };
          
          // Only include optional fields if they have values
          if (data.vehicleMake) updateData.vehicleMake = data.vehicleMake;
          if (data.vehicleModel) updateData.vehicleModel = data.vehicleModel;
          if (data.spaceId) updateData.spaceId = data.spaceId;
          if (data.roomNumber) updateData.roomNumber = data.roomNumber;
          if (data.notes) updateData.notes = data.notes;
          if (data.bookingId) updateData.bookingId = data.bookingId;
          
          await updateRecord(record.id, updateData);
          toast.success('Parking record updated successfully');
        }
      } else {
        // Check-in logic
        const entryTime = new Date();
        const recordData = {
          ...data,
          hotelId: '', // Will be set by hook
          entryTime,
          totalFee: 0, // No charge for parking
          paid: false,
          createdBy: user?.uid || '',
        };

        const recordId = await createRecord(recordData);

        // Update space status if spaceId exists
        if (data.spaceId) {
          const space = spaces.find(s => s.id === data.spaceId);
          if (space) {
            await updateSpace(space.id, {
              status: 'occupied',
              currentVehicleId: recordId,
            });
          }
        }

        toast.success('Vehicle registered successfully');
      }
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error('Parking record error:', error);
      toast.error(record ? 'Failed to update parking record' : 'Failed to register vehicle');
    }
  };

  const selectedSpace = spaces.find(s => s.id === spaceId);
  const isCheckOut = record && !record.exitTime;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {record 
              ? (isCheckOut ? 'Check Out Vehicle' : 'Edit Parking Record') 
              : 'Register Vehicle'}
          </DialogTitle>
          <DialogDescription>
            {record 
              ? (isCheckOut ? 'Check out vehicle from parking' : 'Update parking record')
              : 'Register a new vehicle for parking'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bookingId">Booking (Optional)</Label>
            <Select 
              value={bookingId || 'none'} 
              onValueChange={(value) => setValue('bookingId', value === 'none' ? undefined : value)}
              disabled={!!record}
            >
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
            <Label htmlFor="licensePlate">License Plate *</Label>
            <Input
              id="licensePlate"
              placeholder="ABC-1234"
              {...register('licensePlate')}
              disabled={loading || !!record}
            />
            {errors.licensePlate && (
              <p className="text-sm text-red-500">{errors.licensePlate.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="vehicleMake">Vehicle Make (Optional)</Label>
              <Input
                id="vehicleMake"
                placeholder="Toyota"
                {...register('vehicleMake')}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vehicleModel">Vehicle Model (Optional)</Label>
              <Input
                id="vehicleModel"
                placeholder="Camry"
                {...register('vehicleModel')}
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="parkingType">Parking Type *</Label>
            <Select 
              value={parkingType} 
              onValueChange={(value) => setValue('parkingType', value as ParkingType)}
              disabled={loading || !!record}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="self_park">Self Park</SelectItem>
                <SelectItem value="valet">Valet</SelectItem>
              </SelectContent>
            </Select>
            {errors.parkingType && (
              <p className="text-sm text-red-500">{errors.parkingType.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="spaceId">Parking Space (Optional)</Label>
            <Select 
              value={spaceId || 'none'} 
              onValueChange={(value) => setValue('spaceId', value === 'none' ? undefined : value)}
              disabled={loading || !!record}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select space" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Space Assigned</SelectItem>
                {availableSpaces.map((space) => (
                  <SelectItem key={space.id} value={space.id}>
                    {space.spaceNumber} {space.location ? `(${space.location})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedSpace && (
            <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
              Space: {selectedSpace.spaceNumber} - {selectedSpace.location || 'No location'}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="roomNumber">Room Number (Optional)</Label>
            <Input
              id="roomNumber"
              placeholder="Room number"
              {...register('roomNumber')}
              disabled={loading || !!bookingId}
            />
          </div>

          {isCheckOut && record && (
            <div className="space-y-2">
              <Label>Entry Time</Label>
              <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                {record.entryTime.toLocaleString('en-US')}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Additional notes..."
              {...register('notes')}
              disabled={loading}
              rows={3}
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
              {record 
                ? (isCheckOut ? 'Check Out' : 'Update')
                : 'Register Vehicle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
