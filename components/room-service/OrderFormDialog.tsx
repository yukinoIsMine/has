'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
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
import { RoomServiceOrder, PaymentMethod } from '@/types';
import { useRoomServiceOrders } from '@/hooks/useRoomServiceOrders';
import { useRoomServiceMenu } from '@/hooks/useRoomServiceMenu';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { formatCurrency } from '@/lib/utils';

const orderSchema = z.object({
  bookingId: z.string().min(1, 'Booking is required'),
  items: z.array(z.object({
    menuItemId: z.string().min(1, 'Menu item is required'),
    quantity: z.number().min(1, 'Quantity must be at least 1'),
    specialInstructions: z.string().optional(),
  })).min(1, 'At least one item is required'),
  specialInstructions: z.string().optional(),
  paymentMethod: z.enum(['cash', 'card', 'charge_to_room']),
});

type OrderFormData = z.infer<typeof orderSchema>;

interface OrderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order?: RoomServiceOrder | null;
}

export function OrderFormDialog({ open, onOpenChange, order }: OrderFormDialogProps) {
  const { createOrder, updateOrder, loading } = useRoomServiceOrders();
  const { menuItems } = useRoomServiceMenu();
  const { bookings } = useBookings();
  const { rooms } = useRooms();
  const { user } = useAuthStore();
  const [selectedBooking, setSelectedBooking] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    control,
    formState: { errors },
  } = useForm<OrderFormData>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      bookingId: '',
      items: [{ menuItemId: '', quantity: 1, specialInstructions: '' }],
      specialInstructions: '',
      paymentMethod: 'charge_to_room',
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const bookingId = watch('bookingId');
  const items = watch('items');

  useEffect(() => {
    if (bookingId) {
      setSelectedBooking(bookingId);
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        const room = rooms.find(r => r.id === booking.roomId);
        // Room info will be used in order creation
      }
    }
  }, [bookingId, bookings, rooms]);

  const availableMenuItems = menuItems.filter(item => item.available);

  const calculateTotal = () => {
    let subtotal = 0;
    items.forEach(item => {
      const menuItem = menuItems.find(m => m.id === item.menuItemId);
      if (menuItem) {
        subtotal += menuItem.price * item.quantity;
      }
    });
    const tax = subtotal * 0.05; // 5% tax
    const serviceCharge = subtotal * 0.1; // 10% service charge
    return { subtotal, tax, serviceCharge, total: subtotal + tax + serviceCharge };
  };

  const onSubmit = async (data: OrderFormData) => {
    try {
      const booking = bookings.find(b => b.id === data.bookingId);
      if (!booking) {
        toast.error('Booking not found');
        return;
      }

      const room = rooms.find(r => r.id === booking.roomId);
      if (!room) {
        toast.error('Room not found');
        return;
      }

      const orderItems = data.items.map(item => {
        const menuItem = menuItems.find(m => m.id === item.menuItemId);
        if (!menuItem) throw new Error('Menu item not found');
        return {
          menuItemId: item.menuItemId,
          name: menuItem.name,
          quantity: item.quantity,
          price: menuItem.price,
          subtotal: menuItem.price * item.quantity,
          specialInstructions: item.specialInstructions,
        };
      });

      const { subtotal, tax, serviceCharge, total } = calculateTotal();

      const orderData = {
        ...data,
        hotelId: '',
        roomId: booking.roomId,
        roomNumber: room.number,
        guestName: booking.guestDetails.name,
        items: orderItems,
        subtotal,
        tax,
        serviceCharge,
        total,
        status: 'pending' as const,
        orderedAt: new Date(),
        paid: data.paymentMethod === 'charge_to_room' ? false : true,
        createdBy: user?.uid || '',
      };

      if (order) {
        await updateOrder(order.id, orderData);
        toast.success('Order updated successfully');
      } else {
        await createOrder(orderData);
        toast.success('Order created successfully');
      }
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error('Failed to create order');
      console.error(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{order ? 'Edit Order' : 'New Room Service Order'}</DialogTitle>
          <DialogDescription>
            Create a new room service order for a guest
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bookingId">Booking *</Label>
            <Select value={bookingId} onValueChange={(value) => setValue('bookingId', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select booking" />
              </SelectTrigger>
              <SelectContent>
                {bookings.filter(b => b.status === 'checked_in').map((booking) => (
                  <SelectItem key={booking.id} value={booking.id}>
                    {booking.guestDetails.name} - Room {booking.roomId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.bookingId && <p className="text-sm text-red-500">{errors.bookingId.message}</p>}
          </div>

          <div className="space-y-2">
            <Label>Order Items *</Label>
            {fields.map((field, index) => (
              <div key={field.id} className="flex gap-2 items-end">
                <div className="flex-1">
                  <Select
                    value={items[index]?.menuItemId || ''}
                    onValueChange={(value) => setValue(`items.${index}.menuItemId`, value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select item" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableMenuItems.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name} - {formatCurrency(item.price)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  className="w-20"
                  {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                />
                {fields.length > 1 && (
                  <Button type="button" variant="outline" size="sm" onClick={() => remove(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ menuItemId: '', quantity: 1, specialInstructions: '' })}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Item
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="specialInstructions">Special Instructions</Label>
            <Textarea id="specialInstructions" rows={3} {...register('specialInstructions')} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentMethod">Payment Method *</Label>
            <Select value={watch('paymentMethod')} onValueChange={(value) => setValue('paymentMethod', value as PaymentMethod)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="charge_to_room">Charge to Room</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="bg-gray-50 p-4 rounded">
            <div className="flex justify-between text-sm">
              <span>Subtotal:</span>
              <span>{formatCurrency(calculateTotal().subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Tax:</span>
              <span>{formatCurrency(calculateTotal().tax)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Service Charge:</span>
              <span>{formatCurrency(calculateTotal().serviceCharge)}</span>
            </div>
            <div className="flex justify-between font-bold mt-2 pt-2 border-t">
              <span>Total:</span>
              <span>{formatCurrency(calculateTotal().total)}</span>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {order ? 'Update Order' : 'Create Order'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
