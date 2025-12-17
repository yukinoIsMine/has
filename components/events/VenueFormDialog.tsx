'use client';

import { useEffect, useState } from 'react';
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
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Venue, VenueType } from '@/types';
import { useVenues } from '@/hooks/useVenues';
import { toast } from 'sonner';
import { Loader2, Plus, X } from 'lucide-react';

const venueSchema = z.object({
  name: z.string().min(1, 'Venue name is required'),
  type: z.enum(['meeting_room', 'conference_hall', 'ballroom', 'outdoor', 'rooftop', 'restaurant_private']),
  capacity: z.number().min(1, 'Capacity must be at least 1'),
  location: z.string().min(1, 'Location is required'),
  hourlyRate: z.number().min(0).optional(),
  dailyRate: z.number().min(0).optional(),
  isActive: z.boolean(),
  amenities: z.array(z.string()),
});

type VenueFormData = z.infer<typeof venueSchema>;

interface VenueFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  venue?: Venue | null;
}

export function VenueFormDialog({ open, onOpenChange, venue }: VenueFormDialogProps) {
  const { createVenue, updateVenue, loading } = useVenues();
  const [amenityInput, setAmenityInput] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<VenueFormData>({
    resolver: zodResolver(venueSchema),
    defaultValues: {
      name: '',
      type: 'meeting_room',
      capacity: 10,
      location: '',
      hourlyRate: undefined,
      dailyRate: undefined,
      isActive: true,
      amenities: [],
    },
  });

  const amenities = useWatch({ control, name: 'amenities' });
  const isActive = useWatch({ control, name: 'isActive' });
  const venueType = useWatch({ control, name: 'type' });

  useEffect(() => {
    if (venue) {
      setValue('name', venue.name);
      setValue('type', venue.type);
      setValue('capacity', venue.capacity);
      setValue('location', venue.location);
      setValue('hourlyRate', venue.hourlyRate);
      setValue('dailyRate', venue.dailyRate);
      setValue('isActive', venue.isActive);
      setValue('amenities', venue.amenities || []);
    } else {
      reset();
    }
  }, [venue, setValue, reset]);

  const addAmenity = () => {
    if (amenityInput.trim()) {
      const currentAmenities = amenities || [];
      if (!currentAmenities.includes(amenityInput.trim())) {
        setValue('amenities', [...currentAmenities, amenityInput.trim()]);
        setAmenityInput('');
      }
    }
  };

  const removeAmenity = (amenity: string) => {
    const currentAmenities = amenities || [];
    setValue('amenities', currentAmenities.filter(a => a !== amenity));
  };

  const onSubmit = async (data: VenueFormData) => {
    try {
      if (venue) {
        await updateVenue(venue.id, data);
        toast.success('Venue updated successfully');
      } else {
        await createVenue({
          ...data,
          hotelId: '', // Will be set by the hook
        });
        toast.success('Venue created successfully');
      }
      onOpenChange(false);
      reset();
      setAmenityInput('');
    } catch {
      toast.error(venue ? 'Failed to update venue' : 'Failed to create venue');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{venue ? 'Edit Venue' : 'Add New Venue'}</DialogTitle>
          <DialogDescription>
            {venue ? 'Update venue information' : 'Configure a new event venue'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Venue Name *</Label>
            <Input
              id="name"
              placeholder="Grand Ballroom, Conference Room A, etc."
              {...register('name')}
              disabled={loading}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Venue Type *</Label>
            <Select
              value={venueType}
              onValueChange={(value) => setValue('type', value as VenueType)}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select venue type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="meeting_room">Meeting Room</SelectItem>
                <SelectItem value="conference_hall">Conference Hall</SelectItem>
                <SelectItem value="ballroom">Ballroom</SelectItem>
                <SelectItem value="outdoor">Outdoor</SelectItem>
                <SelectItem value="rooftop">Rooftop</SelectItem>
                <SelectItem value="restaurant_private">Restaurant Private</SelectItem>
              </SelectContent>
            </Select>
            {errors.type && (
              <p className="text-sm text-red-500">{errors.type.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="capacity">Capacity *</Label>
            <Input
              id="capacity"
              type="number"
              min="1"
              {...register('capacity', { valueAsNumber: true })}
              disabled={loading}
            />
            {errors.capacity && (
              <p className="text-sm text-red-500">{errors.capacity.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location *</Label>
            <Input
              id="location"
              placeholder="Floor 3, Building A, etc."
              {...register('location')}
              disabled={loading}
            />
            {errors.location && (
              <p className="text-sm text-red-500">{errors.location.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="hourlyRate">Hourly Rate (MMK)</Label>
              <Input
                id="hourlyRate"
                type="number"
                min="0"
                placeholder="Optional"
                {...register('hourlyRate', { valueAsNumber: true })}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dailyRate">Daily Rate (MMK)</Label>
              <Input
                id="dailyRate"
                type="number"
                min="0"
                placeholder="Optional"
                {...register('dailyRate', { valueAsNumber: true })}
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Amenities</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Add amenity (e.g., Projector, WiFi)"
                value={amenityInput}
                onChange={(e) => setAmenityInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAmenity();
                  }
                }}
                disabled={loading}
              />
              <Button type="button" onClick={addAmenity} disabled={loading}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {amenities && amenities.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {amenities.map((amenity) => (
                  <Badge key={amenity} variant="secondary" className="flex items-center gap-1">
                    {amenity}
                    <button
                      type="button"
                      onClick={() => removeAmenity(amenity)}
                      className="ml-1 hover:text-red-500"
                      disabled={loading}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setValue('isActive', e.target.checked)}
              disabled={loading}
              className="rounded border-gray-300"
            />
            <Label htmlFor="isActive" className="cursor-pointer">
              Active
            </Label>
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
              {venue ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
