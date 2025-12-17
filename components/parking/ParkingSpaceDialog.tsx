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
import { ParkingSpace, ParkingType, ParkingStatus } from '@/types';
import { useParkingSpaces } from '@/hooks/useParkingSpaces';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const spaceSchema = z.object({
  spaceNumber: z.string().min(1, 'Space number is required'),
  type: z.enum(['valet', 'self_park']),
  location: z.string().optional(),
  status: z.enum(['available', 'occupied', 'reserved', 'maintenance']),
});

type SpaceFormData = z.infer<typeof spaceSchema>;

interface ParkingSpaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  space?: ParkingSpace | null;
}

export function ParkingSpaceDialog({ open, onOpenChange, space }: ParkingSpaceDialogProps) {
  const { createSpace, updateSpace, loading } = useParkingSpaces();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<SpaceFormData>({
    resolver: zodResolver(spaceSchema),
    defaultValues: {
      spaceNumber: '',
      type: 'self_park',
      location: '',
      status: 'available',
    },
  });

  const type = useWatch({ control, name: 'type' });
  const status = useWatch({ control, name: 'status' });

  useEffect(() => {
    if (space) {
      setValue('spaceNumber', space.spaceNumber);
      setValue('type', space.type);
      setValue('location', space.location || '');
      setValue('status', space.status);
    } else {
      reset();
    }
  }, [space, setValue, reset]);

  const onSubmit = async (data: SpaceFormData) => {
    try {
      if (space) {
        await updateSpace(space.id, {
          ...data,
          hotelId: space.hotelId,
        });
        toast.success('Parking space updated successfully');
      } else {
        await createSpace({
          ...data,
          hotelId: '', // Will be set by hook
        });
        toast.success('Parking space created successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(space ? 'Failed to update parking space' : 'Failed to create parking space');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{space ? 'Edit Parking Space' : 'Add New Parking Space'}</DialogTitle>
          <DialogDescription>
            {space ? 'Update parking space information' : 'Configure a new parking space'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="spaceNumber">Space Number *</Label>
            <Input
              id="spaceNumber"
              placeholder="A-101, B-205, etc."
              {...register('spaceNumber')}
              disabled={loading}
            />
            {errors.spaceNumber && (
              <p className="text-sm text-red-500">{errors.spaceNumber.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Parking Type *</Label>
            <Select value={type} onValueChange={(value) => setValue('type', value as ParkingType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="self_park">Self Park</SelectItem>
                <SelectItem value="valet">Valet</SelectItem>
              </SelectContent>
            </Select>
            {errors.type && (
              <p className="text-sm text-red-500">{errors.type.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="Level 1, Outdoor, Covered, etc."
              {...register('location')}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select value={status} onValueChange={(value) => setValue('status', value as ParkingStatus)}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="occupied">Occupied</SelectItem>
                <SelectItem value="reserved">Reserved</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
              </SelectContent>
            </Select>
            {errors.status && (
              <p className="text-sm text-red-500">{errors.status.message}</p>
            )}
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
              {space ? 'Update Space' : 'Create Space'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
