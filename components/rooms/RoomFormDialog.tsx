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
import { Room, RoomType, RoomStatus } from '@/types';
import { useRooms } from '@/hooks/useRooms';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const roomSchema = z.object({
  number: z.string().min(1, 'Room number is required'),
  type: z.enum(['single', 'double', 'suite', 'deluxe', 'executive']),
  status: z.enum(['available', 'occupied', 'clean', 'dirty', 'inspect', 'maintenance']),
  price: z.number().min(0, 'Price must be positive'),
  hourlyRate: z.number().min(0, 'Hourly rate must be positive'),
  floor: z.number().min(1, 'Floor must be at least 1'),
  maxOccupancy: z.number().min(1, 'Max occupancy must be at least 1'),
  description: z.string().optional(),
});

type RoomFormData = z.infer<typeof roomSchema>;

interface RoomFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room?: Room | null;
}

export function RoomFormDialog({ open, onOpenChange, room }: RoomFormDialogProps) {
  const { createRoom, updateRoom, loading } = useRooms();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<RoomFormData>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      number: '',
      type: 'single',
      status: 'available',
      price: 0,
      hourlyRate: 0,
      floor: 1,
      maxOccupancy: 2,
      description: '',
    },
  });

  const roomType = useWatch({ control, name: 'type' });
  const roomStatus = useWatch({ control, name: 'status' });

  useEffect(() => {
    if (room) {
      setValue('number', room.number);
      setValue('type', room.type);
      setValue('status', room.status);
      setValue('price', room.price);
      setValue('hourlyRate', room.hourlyRate || 0);
      setValue('floor', room.floor);
      setValue('maxOccupancy', room.maxOccupancy);
      setValue('description', room.description || '');
    } else {
      reset();
    }
  }, [room, setValue, reset]);

  const onSubmit = async (data: RoomFormData) => {
    try {
      if (room) {
        await updateRoom(room.id, data);
        toast.success('Room updated successfully');
      } else {
        await createRoom({
          ...data,
          hotelId: '', // Will be set by the hook
          amenities: [],
          miniBar: [],
          maintenanceStatus: 'ok',
        });
        toast.success('Room created successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(room ? 'Failed to update room' : 'Failed to create room');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{room ? 'Edit Room' : 'Add New Room'}</DialogTitle>
          <DialogDescription>
            {room ? 'Update room information' : 'Create a new room for your hotel'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="number">Room Number *</Label>
            <Input
              id="number"
              placeholder="101"
              {...register('number')}
              disabled={loading}
            />
            {errors.number && (
              <p className="text-sm text-red-500">{errors.number.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Room Type *</Label>
            <Select value={roomType} onValueChange={(value) => setValue('type', value as RoomType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single">Single</SelectItem>
                <SelectItem value="double">Double</SelectItem>
                <SelectItem value="suite">Suite</SelectItem>
                <SelectItem value="deluxe">Deluxe</SelectItem>
                <SelectItem value="executive">Executive</SelectItem>
              </SelectContent>
            </Select>
            {errors.type && (
              <p className="text-sm text-red-500">{errors.type.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select value={roomStatus} onValueChange={(value) => setValue('status', value as RoomStatus)}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="occupied">Occupied</SelectItem>
                <SelectItem value="clean">Clean</SelectItem>
                <SelectItem value="dirty">Dirty</SelectItem>
                <SelectItem value="inspect">Inspect</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
              </SelectContent>
            </Select>
            {errors.status && (
              <p className="text-sm text-red-500">{errors.status.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price per Night *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                placeholder="100"
                {...register('price', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.price && (
                <p className="text-sm text-red-500">{errors.price.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="hourlyRate">Hourly Rate *</Label>
              <Input
                id="hourlyRate"
                type="number"
                step="0.01"
                placeholder="20"
                {...register('hourlyRate', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.hourlyRate && (
                <p className="text-sm text-red-500">{errors.hourlyRate.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="floor">Floor *</Label>
              <Input
                id="floor"
                type="number"
                placeholder="1"
                {...register('floor', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.floor && (
                <p className="text-sm text-red-500">{errors.floor.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxOccupancy">Max Occupancy *</Label>
              <Input
                id="maxOccupancy"
                type="number"
                placeholder="2"
                {...register('maxOccupancy', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.maxOccupancy && (
                <p className="text-sm text-red-500">{errors.maxOccupancy.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Input
              id="description"
              placeholder="Room description, amenities..."
              {...register('description')}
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
              {room ? 'Update Room' : 'Create Room'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
