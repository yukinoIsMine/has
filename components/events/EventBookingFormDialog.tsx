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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EventBooking, EventStatus } from '@/types';
import { useEventBookings } from '@/hooks/useEventBookings';
import { useVenues } from '@/hooks/useVenues';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const eventBookingSchema = z.object({
  venueId: z.string().min(1, 'Venue is required'),
  eventName: z.string().min(1, 'Event name is required'),
  organizerName: z.string().min(1, 'Organizer name is required'),
  organizerEmail: z.string().email('Valid email is required'),
  organizerPhone: z.string().min(1, 'Phone number is required'),
  eventDate: z.string().min(1, 'Event date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  numberOfAttendees: z.number().min(1, 'At least 1 attendee required'),
  setupType: z.string().optional(),
  cateringRequired: z.boolean(),
  cateringDetails: z.string().optional(),
  specialRequirements: z.string().optional(),
  totalCost: z.number().min(0, 'Total cost must be positive'),
  depositPaid: z.number().min(0).optional(),
});

type EventBookingFormData = z.infer<typeof eventBookingSchema>;

interface EventBookingFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking?: EventBooking | null;
}

export function EventBookingFormDialog({ open, onOpenChange, booking }: EventBookingFormDialogProps) {
  const { createBooking, updateBooking, loading } = useEventBookings();
  const { venues } = useVenues();
  const { user } = useAuthStore();
  const [selectedVenueId, setSelectedVenueId] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<EventBookingFormData>({
    resolver: zodResolver(eventBookingSchema),
    defaultValues: {
      venueId: '',
      eventName: '',
      organizerName: '',
      organizerEmail: '',
      organizerPhone: '',
      eventDate: '',
      startTime: '',
      endTime: '',
      numberOfAttendees: 1,
      setupType: '',
      cateringRequired: false,
      cateringDetails: '',
      specialRequirements: '',
      totalCost: 0,
      depositPaid: 0,
    },
  });

  const selectedVenue = venues.find(v => v.id === selectedVenueId);
  const cateringRequired = useWatch({ control, name: 'cateringRequired' });
  const numberOfAttendees = useWatch({ control, name: 'numberOfAttendees' });
  const eventDate = useWatch({ control, name: 'eventDate' });
  const startTime = useWatch({ control, name: 'startTime' });
  const endTime = useWatch({ control, name: 'endTime' });
  const setupType = useWatch({ control, name: 'setupType' });

  // Calculate total cost when venue, date/time, or attendees change
  useEffect(() => {
    if (selectedVenue && eventDate && startTime && endTime) {
      const start = new Date(`${eventDate}T${startTime}`);
      const end = new Date(`${eventDate}T${endTime}`);
      
      if (end > start) {
        const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
        const days = Math.ceil(hours / 24);
        
        let cost = 0;
        if (selectedVenue.hourlyRate && hours < 24) {
          cost = selectedVenue.hourlyRate * hours;
        } else if (selectedVenue.dailyRate) {
          cost = selectedVenue.dailyRate * days;
        } else if (selectedVenue.hourlyRate) {
          cost = selectedVenue.hourlyRate * hours;
        }
        
        setValue('totalCost', cost);
      }
    }
  }, [selectedVenue, eventDate, startTime, endTime, setValue]);

  // Check capacity
  useEffect(() => {
    if (selectedVenue && numberOfAttendees > selectedVenue.capacity) {
      toast.warning(`Number of attendees (${numberOfAttendees}) exceeds venue capacity (${selectedVenue.capacity})`);
    }
  }, [selectedVenue, numberOfAttendees]);

  useEffect(() => {
    if (booking) {
      setValue('venueId', booking.venueId);
      queueMicrotask(() => setSelectedVenueId(booking.venueId));
      setValue('eventName', booking.eventName);
      setValue('organizerName', booking.organizerName);
      setValue('organizerEmail', booking.organizerEmail);
      setValue('organizerPhone', booking.organizerPhone);
      setValue('eventDate', booking.eventDate.toISOString().split('T')[0]);
      setValue('startTime', booking.startTime.toTimeString().slice(0, 5));
      setValue('endTime', booking.endTime.toTimeString().slice(0, 5));
      setValue('numberOfAttendees', booking.numberOfAttendees);
      setValue('setupType', booking.setupType || '');
      setValue('cateringRequired', booking.cateringRequired);
      setValue('cateringDetails', booking.cateringDetails || '');
      setValue('specialRequirements', booking.specialRequirements || '');
      setValue('totalCost', booking.totalCost);
      setValue('depositPaid', booking.depositPaid || 0);
    } else {
      reset();
      queueMicrotask(() => setSelectedVenueId(''));
    }
  }, [booking, setValue, reset]);

  const onSubmit = async (data: EventBookingFormData) => {
    try {
      const selectedVenue = venues.find(v => v.id === data.venueId);
      if (!selectedVenue) {
        toast.error('Selected venue not found');
        return;
      }

      const eventDateObj = new Date(data.eventDate);
      const startTimeObj = new Date(`${data.eventDate}T${data.startTime}`);
      const endTimeObj = new Date(`${data.eventDate}T${data.endTime}`);

      if (endTimeObj <= startTimeObj) {
        toast.error('End time must be after start time');
        return;
      }

      if (data.numberOfAttendees > selectedVenue.capacity) {
        toast.error(`Number of attendees exceeds venue capacity (${selectedVenue.capacity})`);
        return;
      }

      const bookingData = {
        venueId: data.venueId,
        venueName: selectedVenue.name,
        eventName: data.eventName,
        organizerName: data.organizerName,
        organizerEmail: data.organizerEmail,
        organizerPhone: data.organizerPhone,
        eventDate: eventDateObj,
        startTime: startTimeObj,
        endTime: endTimeObj,
        numberOfAttendees: data.numberOfAttendees,
        setupType: data.setupType || undefined,
        equipmentNeeded: [],
        cateringRequired: data.cateringRequired,
        cateringDetails: data.cateringDetails || undefined,
        specialRequirements: data.specialRequirements || undefined,
        status: (booking ? booking.status : 'inquiry') as EventStatus,
        totalCost: data.totalCost,
        depositPaid: data.depositPaid || 0,
        balance: data.totalCost - (data.depositPaid || 0),
        hotelId: '', // Will be set by hook
        createdBy: user?.uid || '',
      };

      if (booking) {
        await updateBooking(booking.id, bookingData);
        toast.success('Event booking updated successfully');
      } else {
        await createBooking(bookingData);
        toast.success('Event booking created successfully');
      }
      onOpenChange(false);
      reset();
      setSelectedVenueId('');
    } catch (error) {
      console.error('Event booking error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(booking ? `Failed to update booking: ${errorMessage}` : `Failed to create booking: ${errorMessage}`);
    }
  };

  const availableVenues = venues.filter(v => v.isActive);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{booking ? 'Edit Event Booking' : 'New Event Booking'}</DialogTitle>
          <DialogDescription>
            {booking ? 'Update event booking information' : 'Create a new event or meeting booking'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="venueId">Venue *</Label>
              <Select
                value={selectedVenueId}
                onValueChange={(value) => {
                  setSelectedVenueId(value);
                  setValue('venueId', value);
                }}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select venue" />
                </SelectTrigger>
                <SelectContent>
                  {availableVenues.map((venue) => (
                    <SelectItem key={venue.id} value={venue.id}>
                      {venue.name} (Capacity: {venue.capacity})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.venueId && (
                <p className="text-sm text-red-500">{errors.venueId.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="eventName">Event Name *</Label>
              <Input
                id="eventName"
                placeholder="Corporate Meeting, Wedding, etc."
                {...register('eventName')}
                disabled={loading}
              />
              {errors.eventName && (
                <p className="text-sm text-red-500">{errors.eventName.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="organizerName">Organizer Name *</Label>
              <Input
                id="organizerName"
                {...register('organizerName')}
                disabled={loading}
              />
              {errors.organizerName && (
                <p className="text-sm text-red-500">{errors.organizerName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="organizerEmail">Email *</Label>
              <Input
                id="organizerEmail"
                type="email"
                {...register('organizerEmail')}
                disabled={loading}
              />
              {errors.organizerEmail && (
                <p className="text-sm text-red-500">{errors.organizerEmail.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="organizerPhone">Phone *</Label>
              <Input
                id="organizerPhone"
                {...register('organizerPhone')}
                disabled={loading}
              />
              {errors.organizerPhone && (
                <p className="text-sm text-red-500">{errors.organizerPhone.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="eventDate">Event Date *</Label>
              <Input
                id="eventDate"
                type="date"
                {...register('eventDate')}
                disabled={loading}
              />
              {errors.eventDate && (
                <p className="text-sm text-red-500">{errors.eventDate.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="startTime">Start Time *</Label>
              <Input
                id="startTime"
                type="time"
                {...register('startTime')}
                disabled={loading}
              />
              {errors.startTime && (
                <p className="text-sm text-red-500">{errors.startTime.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="endTime">End Time *</Label>
              <Input
                id="endTime"
                type="time"
                {...register('endTime')}
                disabled={loading}
              />
              {errors.endTime && (
                <p className="text-sm text-red-500">{errors.endTime.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="numberOfAttendees">Attendees *</Label>
              <Input
                id="numberOfAttendees"
                type="number"
                min="1"
                max={selectedVenue?.capacity}
                {...register('numberOfAttendees', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.numberOfAttendees && (
                <p className="text-sm text-red-500">{errors.numberOfAttendees.message}</p>
              )}
              {selectedVenue && (
                <p className="text-xs text-gray-500">Capacity: {selectedVenue.capacity}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="setupType">Setup Type</Label>
              <Select
                value={setupType || ''}
                onValueChange={(value) => setValue('setupType', value)}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select setup type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="theater">Theater</SelectItem>
                  <SelectItem value="classroom">Classroom</SelectItem>
                  <SelectItem value="banquet">Banquet</SelectItem>
                  <SelectItem value="boardroom">Boardroom</SelectItem>
                  <SelectItem value="u_shape">U-Shape</SelectItem>
                  <SelectItem value="cocktail">Cocktail</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalCost">Total Cost (MMK) *</Label>
              <Input
                id="totalCost"
                type="number"
                min="0"
                {...register('totalCost', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.totalCost && (
                <p className="text-sm text-red-500">{errors.totalCost.message}</p>
              )}
              {selectedVenue && (
                <p className="text-xs text-gray-500">
                  {selectedVenue.hourlyRate && `Hourly: ${formatCurrency(selectedVenue.hourlyRate)}`}
                  {selectedVenue.dailyRate && ` | Daily: ${formatCurrency(selectedVenue.dailyRate)}`}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="depositPaid">Deposit Paid (MMK)</Label>
            <Input
              id="depositPaid"
              type="number"
              min="0"
              {...register('depositPaid', { valueAsNumber: true })}
              disabled={loading}
            />
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="cateringRequired"
              checked={cateringRequired}
              onChange={(e) => setValue('cateringRequired', e.target.checked)}
              disabled={loading}
              className="rounded border-gray-300"
            />
            <Label htmlFor="cateringRequired" className="cursor-pointer">
              Catering Required
            </Label>
          </div>

          {cateringRequired && (
            <div className="space-y-2">
              <Label htmlFor="cateringDetails">Catering Details</Label>
              <Textarea
                id="cateringDetails"
                placeholder="Specify catering requirements..."
                {...register('cateringDetails')}
                disabled={loading}
                rows={3}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="specialRequirements">Special Requirements</Label>
            <Textarea
              id="specialRequirements"
              placeholder="Any special requirements or notes..."
              {...register('specialRequirements')}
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
              {booking ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
