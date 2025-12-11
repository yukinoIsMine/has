'use client';

import { useEffect, useState } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ConciergeRequest, ConciergeRequestCategory, PaymentMethod } from '@/types';
import { useConciergeRequests } from '@/hooks/useConciergeRequests';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const conciergeRequestSchema = z.object({
  guestName: z.string().min(2, 'Guest name is required'),
  guestPhone: z.string().optional(),
  bookingId: z.string().optional(),
  roomNumber: z.string().optional(),
  category: z.enum(['transportation', 'tickets', 'restaurant', 'entertainment', 'shopping', 'tour', 'other']),
  request: z.string().min(5, 'Request description is required'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  estimatedCost: z.number().min(0).optional(),
  actualCost: z.number().min(0).optional(),
  paymentMethod: z.enum(['cash', 'card', 'charge_to_room']).optional(),
  paid: z.boolean().optional(),
  notes: z.string().optional(),
}).refine((data) => {
  // If payment method is cash or card, paid should be set
  if (data.paymentMethod === 'cash' || data.paymentMethod === 'card') {
    return data.paid === true;
  }
  return true;
}, {
  message: 'Payment must be marked as paid for cash or card payments',
  path: ['paid'],
});

type ConciergeRequestFormData = z.infer<typeof conciergeRequestSchema>;

interface ConciergeRequestFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request?: ConciergeRequest | null;
  onSuccess?: () => void;
}

export function ConciergeRequestFormDialog({ open, onOpenChange, request, onSuccess }: ConciergeRequestFormDialogProps) {
  const { createRequest, updateRequest, loading } = useConciergeRequests();
  const { bookings } = useBookings();
  const { rooms } = useRooms();
  const { user } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ConciergeRequestFormData>({
    resolver: zodResolver(conciergeRequestSchema),
    defaultValues: {
      guestName: '',
      guestPhone: '',
      bookingId: '',
      roomNumber: '',
      category: 'other',
      request: '',
      priority: 'medium',
      estimatedCost: undefined,
      actualCost: undefined,
      paymentMethod: undefined,
      paid: false,
      notes: '',
    },
  });

  const bookingId = watch('bookingId');
  const paymentMethod = watch('paymentMethod');
  const actualCost = watch('actualCost');
  const paid = watch('paid');

  // Auto-fill room number when booking is selected
  useEffect(() => {
    if (bookingId) {
      setSelectedBookingId(bookingId);
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        const room = rooms.find(r => r.id === booking.roomId);
        if (room) {
          setValue('roomNumber', room.number);
        }
      }
    } else {
      setSelectedBookingId('');
      setValue('roomNumber', '');
    }
  }, [bookingId, bookings, rooms, setValue]);

  // Auto-set total from actualCost
  useEffect(() => {
    if (actualCost !== undefined && actualCost > 0) {
      // Total will be set from actualCost when creating/updating
    }
  }, [actualCost]);

  // Reset form when dialog opens/closes or request changes
  useEffect(() => {
    if (open) {
      if (request) {
        setValue('guestName', request.guestName);
        setValue('guestPhone', request.guestPhone || '');
        setValue('bookingId', request.bookingId || '');
        setValue('roomNumber', request.roomNumber || '');
        setValue('category', request.category);
        setValue('request', request.request);
        setValue('priority', request.priority);
        setValue('estimatedCost', request.estimatedCost);
        setValue('actualCost', request.actualCost);
        setValue('paymentMethod', request.paymentMethod);
        setValue('paid', request.paid || false);
        setValue('notes', request.notes || '');
        if (request.bookingId) {
          setSelectedBookingId(request.bookingId);
        }
      } else {
        reset();
        setSelectedBookingId('');
      }
    }
  }, [open, request, setValue, reset]);

  const onSubmit = async (data: ConciergeRequestFormData) => {
    setIsSubmitting(true);
    try {
      const booking = bookingId ? bookings.find(b => b.id === bookingId) : null;
      const room = booking ? rooms.find(r => r.id === booking.roomId) : null;

      const requestData: Omit<ConciergeRequest, 'id' | 'createdAt' | 'updatedAt'> = {
        hotelId: '', // Will be set by hook
        guestName: data.guestName,
        guestPhone: data.guestPhone || undefined,
        bookingId: data.bookingId || undefined,
        roomId: booking?.roomId || undefined,
        roomNumber: data.roomNumber || undefined,
        category: data.category,
        request: data.request,
        priority: data.priority,
        estimatedCost: data.estimatedCost,
        actualCost: data.actualCost,
        total: data.actualCost || data.estimatedCost || 0, // Use actualCost as total, fallback to estimatedCost
        paymentMethod: data.paymentMethod,
        paid: data.paymentMethod === 'charge_to_room' ? false : (data.paid || false),
        notes: data.notes || undefined,
        status: request?.status || 'pending',
        createdBy: request?.createdBy || user?.uid || '',
      };

      if (request) {
        await updateRequest(request.id, requestData);
        toast.success('Concierge request updated successfully');
      } else {
        await createRequest(requestData);
        toast.success('Concierge request created successfully');
      }

      onOpenChange(false);
      if (onSuccess) onSuccess();
      reset();
    } catch (err) {
      toast.error(request ? 'Failed to update request' : 'Failed to create request');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get available bookings (checked in or pending)
  const availableBookings = bookings.filter(b => 
    b.status === 'checked_in' || b.status === 'pending'
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{request ? 'Edit Concierge Request' : 'New Concierge Request'}</DialogTitle>
          <DialogDescription>
            {request ? 'Update concierge request details' : 'Create a new concierge request for a guest'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="guestName">Guest Name *</Label>
              <Input
                id="guestName"
                {...register('guestName')}
                placeholder="Enter guest name"
              />
              {errors.guestName && (
                <p className="text-sm text-red-500">{errors.guestName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestPhone">Guest Phone</Label>
              <Input
                id="guestPhone"
                {...register('guestPhone')}
                placeholder="Enter phone number"
              />
              {errors.guestPhone && (
                <p className="text-sm text-red-500">{errors.guestPhone.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="bookingId">Booking (Optional)</Label>
              <Select
                value={bookingId || undefined}
                onValueChange={(value) => {
                  if (value === 'none') {
                    setValue('bookingId', undefined);
                  } else {
                    setValue('bookingId', value);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select booking" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {availableBookings.map((booking) => (
                    <SelectItem key={booking.id} value={booking.id}>
                      {booking.guestDetails.name} - Room {rooms.find(r => r.id === booking.roomId)?.number || booking.roomId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="roomNumber">Room Number</Label>
              <Input
                id="roomNumber"
                {...register('roomNumber')}
                placeholder="Auto-filled from booking"
                disabled={!!bookingId}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select
                value={watch('category')}
                onValueChange={(value) => setValue('category', value as ConciergeRequestCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="transportation">Transportation</SelectItem>
                  <SelectItem value="tickets">Tickets</SelectItem>
                  <SelectItem value="restaurant">Restaurant</SelectItem>
                  <SelectItem value="entertainment">Entertainment</SelectItem>
                  <SelectItem value="shopping">Shopping</SelectItem>
                  <SelectItem value="tour">Tour</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              {errors.category && (
                <p className="text-sm text-red-500">{errors.category.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Priority *</Label>
              <Select
                value={watch('priority')}
                onValueChange={(value) => setValue('priority', value as 'low' | 'medium' | 'high' | 'urgent')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
              {errors.priority && (
                <p className="text-sm text-red-500">{errors.priority.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="request">Request Description *</Label>
            <Textarea
              id="request"
              {...register('request')}
              placeholder="Describe the concierge request..."
              rows={4}
            />
            {errors.request && (
              <p className="text-sm text-red-500">{errors.request.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="estimatedCost">Estimated Cost</Label>
              <Input
                id="estimatedCost"
                type="number"
                step="0.01"
                min="0"
                {...register('estimatedCost', { valueAsNumber: true })}
                placeholder="0.00"
              />
              {errors.estimatedCost && (
                <p className="text-sm text-red-500">{errors.estimatedCost.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="actualCost">Actual Cost</Label>
              <Input
                id="actualCost"
                type="number"
                step="0.01"
                min="0"
                {...register('actualCost', { valueAsNumber: true })}
                placeholder="0.00"
              />
              {errors.actualCost && (
                <p className="text-sm text-red-500">{errors.actualCost.message}</p>
              )}
              {actualCost !== undefined && actualCost > 0 && (
                <p className="text-sm text-gray-600">Total: {formatCurrency(actualCost)}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method</Label>
              <Select
                value={paymentMethod || undefined}
                onValueChange={(value) => {
                  if (value === 'none') {
                    setValue('paymentMethod', undefined);
                  } else {
                    setValue('paymentMethod', value as PaymentMethod);
                    if (value === 'charge_to_room') {
                      setValue('paid', false);
                    }
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="charge_to_room">Charge to Room</SelectItem>
                </SelectContent>
              </Select>
              {errors.paymentMethod && (
                <p className="text-sm text-red-500">{errors.paymentMethod.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="paid">Payment Status</Label>
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="paid"
                  checked={paid || false}
                  onCheckedChange={(checked) => setValue('paid', checked as boolean)}
                  disabled={paymentMethod === 'charge_to_room' || !paymentMethod}
                />
                <Label htmlFor="paid" className="font-normal cursor-pointer">
                  Paid
                </Label>
              </div>
              {paymentMethod === 'charge_to_room' && (
                <p className="text-xs text-gray-500">Payment will be charged to room at checkout</p>
              )}
              {errors.paid && (
                <p className="text-sm text-red-500">{errors.paid.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              {...register('notes')}
              placeholder="Additional notes..."
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || loading}>
              {isSubmitting || loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {request ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                request ? 'Update Request' : 'Create Request'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
