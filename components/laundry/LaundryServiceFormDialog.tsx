'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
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
import { LaundryService, LaundryServiceType, LaundryItemType, PaymentMethod } from '@/types';
import { useLaundryServices } from '@/hooks/useLaundryServices';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const laundryItemSchema = z.object({
  itemType: z.enum(['shirt', 'pants', 'dress', 'suit', 'jacket', 'underwear', 'towel', 'bedding', 'other']),
  quantity: z.number().min(1, 'Quantity must be at least 1'),
  description: z.string().optional(),
  price: z.number().min(0, 'Price must be positive'),
});

const laundryServiceSchema = z.object({
  guestName: z.string().min(2, 'Guest name is required'),
  bookingId: z.string().optional(),
  roomNumber: z.string().optional(),
  serviceType: z.enum(['wash_fold', 'dry_clean', 'pressing', 'express']),
  items: z.array(laundryItemSchema).min(1, 'At least one item is required'),
  tax: z.number().min(0).default(0),
  serviceCharge: z.number().min(0).default(0),
  paymentMethod: z.enum(['cash', 'card', 'charge_to_room']),
  paid: z.boolean().optional(),
  specialInstructions: z.string().optional(),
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

type LaundryServiceFormData = z.infer<typeof laundryServiceSchema>;

interface LaundryServiceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service?: LaundryService | null;
  onSuccess?: () => void;
}

// Default prices for different item types
const defaultPrices: Record<LaundryItemType, number> = {
  shirt: 5.00,
  pants: 7.00,
  dress: 12.00,
  suit: 25.00,
  jacket: 15.00,
  underwear: 3.00,
  towel: 4.00,
  bedding: 20.00,
  other: 10.00,
};

export function LaundryServiceFormDialog({ open, onOpenChange, service, onSuccess }: LaundryServiceFormDialogProps) {
  const { createService, updateService, loading } = useLaundryServices();
  const { bookings } = useBookings();
  const { rooms } = useRooms();
  const { user } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<LaundryServiceFormData>({
    resolver: zodResolver(laundryServiceSchema),
    defaultValues: {
      guestName: '',
      bookingId: '',
      roomNumber: '',
      serviceType: 'wash_fold',
      items: [{ itemType: 'shirt', quantity: 1, description: '', price: defaultPrices.shirt }],
      tax: 0,
      serviceCharge: 0,
      paymentMethod: 'charge_to_room',
      paid: false,
      specialInstructions: '',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const bookingId = useWatch({ control, name: 'bookingId' });
  const paymentMethod = useWatch({ control, name: 'paymentMethod' });
  const paid = useWatch({ control, name: 'paid' });
  const items = useWatch({ control, name: 'items' });
  const tax = useWatch({ control, name: 'tax' });
  const serviceCharge = useWatch({ control, name: 'serviceCharge' });
  const serviceType = useWatch({ control, name: 'serviceType' });

  // Calculate subtotal from items
  const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  // Round to nearest integer (MMK doesn't use decimals) to avoid floating point precision issues
  const total = Math.round(subtotal + (tax || 0) + (serviceCharge || 0));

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
        if (!service) {
          setValue('guestName', booking.guestDetails.name || '');
        }
      }
    } else {
      setSelectedBookingId('');
      setValue('roomNumber', '');
    }
  }, [bookingId, bookings, rooms, setValue, service]);

  // Reset form when dialog opens/closes or service changes
  useEffect(() => {
    if (open) {
      if (service) {
        setValue('guestName', service.guestName);
        setValue('bookingId', service.bookingId || '');
        setValue('roomNumber', service.roomNumber || '');
        setValue('serviceType', service.serviceType);
        setValue('items', service.items);
        setValue('tax', service.tax);
        setValue('serviceCharge', service.serviceCharge);
        setValue('paymentMethod', service.paymentMethod);
        setValue('paid', service.paid || false);
        setValue('specialInstructions', service.specialInstructions || '');
        if (service.bookingId) {
          setSelectedBookingId(service.bookingId);
        }
      } else {
        reset();
        setSelectedBookingId('');
      }
    }
  }, [open, service, setValue, reset]);

  const onSubmit = async (data: LaundryServiceFormData) => {
    setIsSubmitting(true);
    try {
      const booking = bookingId ? bookings.find(b => b.id === bookingId) : null;
      const room = booking ? rooms.find(r => r.id === booking.roomId) : null;

      const serviceData: Omit<LaundryService, 'id' | 'createdAt' | 'updatedAt'> = {
        hotelId: '', // Will be set by hook
        bookingId: data.bookingId || '',
        roomId: booking?.roomId || room?.id || '',
        roomNumber: data.roomNumber || '',
        guestName: data.guestName,
        serviceType: data.serviceType,
        items: data.items,
        subtotal: Math.round(subtotal),
        tax: Math.round(data.tax || 0),
        serviceCharge: Math.round(data.serviceCharge || 0),
        total: total, // Already rounded above
        status: service?.status || 'requested',
        specialInstructions: data.specialInstructions && data.specialInstructions.trim() ? data.specialInstructions.trim() : undefined,
        requestedAt: service?.requestedAt || new Date(),
        paymentMethod: data.paymentMethod,
        paid: data.paymentMethod === 'charge_to_room' ? false : (data.paid || false),
        createdBy: service?.createdBy || user?.uid || '',
      };

      if (service) {
        await updateService(service.id, serviceData);
        toast.success('Laundry service updated successfully');
      } else {
        await createService(serviceData);
        toast.success('Laundry service created successfully');
      }

      onOpenChange(false);
      if (onSuccess) onSuccess();
      reset();
    } catch (err) {
      toast.error(service ? 'Failed to update service' : 'Failed to create service');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get available bookings (checked in or pending)
  const availableBookings = bookings.filter(b => 
    b.status === 'checked_in' || b.status === 'pending'
  );

  const addItem = () => {
    append({ itemType: 'shirt', quantity: 1, description: '', price: defaultPrices.shirt });
  };

  const updateItemPrice = (index: number, itemType: LaundryItemType) => {
    setValue(`items.${index}.price`, defaultPrices[itemType], { shouldValidate: true });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{service ? 'Edit Laundry Service' : 'New Laundry Service'}</DialogTitle>
          <DialogDescription>
            {service ? 'Update laundry service details' : 'Create a new laundry service request'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((data) => onSubmit(data as unknown as LaundryServiceFormData))} className="space-y-4">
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
              <Label htmlFor="serviceType">Service Type *</Label>
              <Select
                value={serviceType}
                onValueChange={(value) => setValue('serviceType', value as LaundryServiceType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="wash_fold">Wash & Fold</SelectItem>
                  <SelectItem value="dry_clean">Dry Clean</SelectItem>
                  <SelectItem value="pressing">Pressing</SelectItem>
                  <SelectItem value="express">Express</SelectItem>
                </SelectContent>
              </Select>
              {errors.serviceType && (
                <p className="text-sm text-red-500">{errors.serviceType.message}</p>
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Items *</Label>
              <Button type="button" variant="outline" size="sm" onClick={addItem}>
                <Plus className="h-4 w-4 mr-1" />
                Add Item
              </Button>
            </div>
            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 gap-2 items-end p-3 border rounded-lg">
                <div className="col-span-3 space-y-1">
                  <Label className="text-xs">Item Type</Label>
                  <Select
                    value={items?.[index]?.itemType || ''}
                    onValueChange={(value) => {
                      setValue(`items.${index}.itemType`, value as LaundryItemType);
                      updateItemPrice(index, value as LaundryItemType);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="shirt">Shirt</SelectItem>
                      <SelectItem value="pants">Pants</SelectItem>
                      <SelectItem value="dress">Dress</SelectItem>
                      <SelectItem value="suit">Suit</SelectItem>
                      <SelectItem value="jacket">Jacket</SelectItem>
                      <SelectItem value="underwear">Underwear</SelectItem>
                      <SelectItem value="towel">Towel</SelectItem>
                      <SelectItem value="bedding">Bedding</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Price Each</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    {...register(`items.${index}.price`, { valueAsNumber: true })}
                  />
                </div>
                <div className="col-span-3 space-y-1">
                  <Label className="text-xs">Description</Label>
                  <Input
                    {...register(`items.${index}.description`)}
                    placeholder="Optional"
                  />
                </div>
                <div className="col-span-1 space-y-1">
                  <Label className="text-xs">Total</Label>
                  <div className="text-sm font-medium pt-2">
                    {formatCurrency((items?.[index]?.quantity || 0) * (items?.[index]?.price || 0))}
                  </div>
                </div>
                <div className="col-span-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => remove(index)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            {errors.items && (
              <p className="text-sm text-red-500">{errors.items.message}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
            <div className="space-y-1">
              <Label className="text-sm text-gray-600">Subtotal</Label>
              <div className="text-lg font-semibold">{formatCurrency(subtotal)}</div>
            </div>
            <div className="space-y-1">
              <Label className="text-sm text-gray-600">Tax</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register('tax', { valueAsNumber: true })}
                className="w-full"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-sm text-gray-600">Service Charge</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register('serviceCharge', { valueAsNumber: true })}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex justify-end p-4 bg-blue-50 rounded-lg">
            <div className="space-y-1">
              <Label className="text-sm text-gray-600">Total</Label>
              <div className="text-2xl font-bold text-blue-600">{formatCurrency(total)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method *</Label>
              <Select
                value={paymentMethod || undefined}
                onValueChange={(value) => {
                  setValue('paymentMethod', value as PaymentMethod);
                  if (value === 'charge_to_room') {
                    setValue('paid', false);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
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
            <Label htmlFor="specialInstructions">Special Instructions</Label>
            <Textarea
              id="specialInstructions"
              {...register('specialInstructions')}
              placeholder="Any special instructions for the laundry service..."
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
                  {service ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                service ? 'Update Service' : 'Create Service'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
