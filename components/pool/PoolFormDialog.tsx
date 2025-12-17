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
import { Pool, PoolStatus } from '@/types';
import { usePools } from '@/hooks/usePools';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const poolSchema = z.object({
  name: z.string().min(1, 'Pool name is required'),
  location: z.string().min(1, 'Location is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1'),
  currentOccupancy: z.number().min(0, 'Occupancy cannot be negative'),
  status: z.enum(['open', 'closed', 'maintenance', 'emergency']),
  temperature: z.number().optional(),
  operatingHours: z.object({
    open: z.string().min(1, 'Open time is required'),
    close: z.string().min(1, 'Close time is required'),
  }),
  lifeguardRequired: z.boolean(),
  pricePerPerson: z.number().min(0, 'Price cannot be negative').optional(),
});

type PoolFormData = z.infer<typeof poolSchema>;

interface PoolFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pool?: Pool | null;
}

export function PoolFormDialog({ open, onOpenChange, pool }: PoolFormDialogProps) {
  const { createPool, updatePool, loading } = usePools();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<PoolFormData>({
    resolver: zodResolver(poolSchema),
    defaultValues: {
      name: '',
      location: '',
      capacity: 20,
      currentOccupancy: 0,
      status: 'open',
      temperature: undefined,
      operatingHours: {
        open: '06:00',
        close: '22:00',
      },
      lifeguardRequired: false,
      pricePerPerson: undefined,
    },
  });

  const status = useWatch({ control, name: 'status' });
  const lifeguardRequired = useWatch({ control, name: 'lifeguardRequired' });

  useEffect(() => {
    if (pool) {
      setValue('name', pool.name);
      setValue('location', pool.location);
      setValue('capacity', pool.capacity);
      setValue('currentOccupancy', pool.currentOccupancy);
      setValue('status', pool.status);
      setValue('temperature', pool.temperature);
      setValue('operatingHours', pool.operatingHours);
      setValue('lifeguardRequired', pool.lifeguardRequired);
      setValue('pricePerPerson', pool.pricePerPerson);
    } else {
      reset();
    }
  }, [pool, setValue, reset]);

  const onSubmit = async (data: PoolFormData) => {
    try {
      if (pool) {
        await updatePool(pool.id, data);
        toast.success('Pool updated successfully');
      } else {
        await createPool({
          ...data,
          hotelId: '', // Will be set by hook
        });
        toast.success('Pool created successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(pool ? 'Failed to update pool' : 'Failed to create pool');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{pool ? 'Edit Pool' : 'Add New Pool'}</DialogTitle>
          <DialogDescription>
            {pool ? 'Update pool information' : 'Configure a new swimming pool'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Pool Name *</Label>
            <Input
              id="name"
              placeholder="Main Pool, Infinity Pool, etc."
              {...register('name')}
              disabled={loading}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location *</Label>
            <Input
              id="location"
              placeholder="Ground floor, Rooftop, etc."
              {...register('location')}
              disabled={loading}
            />
            {errors.location && (
              <p className="text-sm text-red-500">{errors.location.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="capacity">Max Capacity *</Label>
              <Input
                id="capacity"
                type="number"
                placeholder="20"
                {...register('capacity', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.capacity && (
                <p className="text-sm text-red-500">{errors.capacity.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="currentOccupancy">Current Occupancy</Label>
              <Input
                id="currentOccupancy"
                type="number"
                placeholder="0"
                {...register('currentOccupancy', { valueAsNumber: true })}
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select value={status} onValueChange={(value) => setValue('status', value as PoolStatus)}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="emergency">Emergency</SelectItem>
              </SelectContent>
            </Select>
            {errors.status && (
              <p className="text-sm text-red-500">{errors.status.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="temperature">Water Temperature (°C)</Label>
            <Input
              id="temperature"
              type="number"
              step="0.1"
              placeholder="28"
              {...register('temperature', { valueAsNumber: true })}
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="openTime">Open Time *</Label>
              <Input
                id="openTime"
                type="time"
                {...register('operatingHours.open')}
                disabled={loading}
              />
              {errors.operatingHours?.open && (
                <p className="text-sm text-red-500">{errors.operatingHours.open.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="closeTime">Close Time *</Label>
              <Input
                id="closeTime"
                type="time"
                {...register('operatingHours.close')}
                disabled={loading}
              />
              {errors.operatingHours?.close && (
                <p className="text-sm text-red-500">{errors.operatingHours.close.message}</p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="lifeguardRequired"
              checked={lifeguardRequired}
              onChange={(e) => setValue('lifeguardRequired', e.target.checked)}
              className="rounded"
              disabled={loading}
            />
            <Label htmlFor="lifeguardRequired" className="cursor-pointer">
              Lifeguard Required
            </Label>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pricePerPerson">Price Per Person (for non-booking guests)</Label>
            <Input
              id="pricePerPerson"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              {...register('pricePerPerson', { valueAsNumber: true })}
              disabled={loading}
            />
            <p className="text-xs text-gray-500">
              Guests with bookings get free access. Non-booking guests will be charged this amount per person.
            </p>
            {errors.pricePerPerson && (
              <p className="text-sm text-red-500">{errors.pricePerPerson.message}</p>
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
              {pool ? 'Update Pool' : 'Create Pool'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
