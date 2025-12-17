'use client';

import { useEffect } from 'react';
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
import { RestaurantOrder } from '@/types';
import { useRestaurantOrders } from '@/hooks/useRestaurantOrders';
import { useRestaurantMenu } from '@/hooks/useRestaurantMenu';
import { useRestaurantTables } from '@/hooks/useRestaurantTables';
import { useRestaurantReservations } from '@/hooks/useRestaurantReservations';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useHotelStore } from '@/stores/hotelStore';
import { formatCurrency } from '@/lib/utils';

const orderSchema = z.object({
  tableId: z.string().min(1, 'Table is required'),
  items: z.array(z.object({
    menuItemId: z.string().min(1, 'Menu item is required'),
    quantity: z.number().min(1, 'Quantity must be at least 1'),
    specialInstructions: z.string().optional(),
  })).min(1, 'At least one item is required'),
  specialInstructions: z.string().optional(),
});

type OrderFormData = z.infer<typeof orderSchema>;

interface OrderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order?: RestaurantOrder | null;
  initialTableId?: string;
}

export function OrderFormDialog({ open, onOpenChange, order, initialTableId }: OrderFormDialogProps) {
  const { createOrder, updateOrder, loading } = useRestaurantOrders();
  const { menuItems } = useRestaurantMenu();
  const { tables } = useRestaurantTables();
  const { reservations } = useRestaurantReservations();
  const { user } = useAuthStore();
  const { selectedHotel } = useHotelStore();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<OrderFormData>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      tableId: initialTableId || '',
      items: [{ menuItemId: '', quantity: 1, specialInstructions: '' }],
      specialInstructions: '',
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const tableId = useWatch({ control, name: 'tableId' });
  const items = useWatch({ control, name: 'items' });

  useEffect(() => {
    if (initialTableId && !order) {
      setValue('tableId', initialTableId);
    }
  }, [initialTableId, setValue, order]);

  // Get available tables (occupied or reserved)
  const availableTables = tables.filter(t => 
    t.status === 'occupied' || t.status === 'reserved'
  );

  // Get reservation for selected table
  const tableReservation = tableId 
    ? reservations.find(r => r.tableId === tableId && ['pending', 'confirmed', 'seated'].includes(r.status))
    : null;

  const availableMenuItems = menuItems.filter(item => item.available);

  const calculateTotal = () => {
    let subtotal = 0;
    items.forEach(item => {
      const menuItem = menuItems.find(m => m.id === item.menuItemId);
      if (menuItem) {
        subtotal += menuItem.price * item.quantity;
      }
    });
    
    // Use hotel tax config or defaults
    const taxRate = selectedHotel?.taxConfig?.vat || 0;
    const serviceChargeRate = selectedHotel?.taxConfig?.serviceCharge || 0;
    
    const tax = (subtotal * taxRate) / 100;
    const serviceCharge = (subtotal * serviceChargeRate) / 100;
    return { subtotal, tax, serviceCharge, total: subtotal + tax + serviceCharge };
  };

  const onSubmit = async (data: OrderFormData) => {
    try {
      const table = tables.find(t => t.id === data.tableId);
      if (!table) {
        toast.error('Table not found');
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
        tableNumber: table.tableNumber,
        reservationId: tableReservation?.id,
        items: orderItems,
        subtotal,
        tax,
        serviceCharge,
        total,
        status: 'pending' as const,
        orderedAt: new Date(),
        paymentMethod: 'cash' as const, // Default, will be set during payment
        paid: false,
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
          <DialogTitle>{order ? 'Edit Order' : 'New Restaurant Order'}</DialogTitle>
          <DialogDescription>
            Create a new order for a table
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tableId">Table *</Label>
            <Select value={tableId} onValueChange={(value) => setValue('tableId', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select table" />
              </SelectTrigger>
              <SelectContent>
                {availableTables.map((table) => (
                  <SelectItem key={table.id} value={table.id}>
                    Table {table.tableNumber} - {table.status} {table.location ? `(${table.location})` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.tableId && <p className="text-sm text-red-500">{errors.tableId.message}</p>}
            {tableReservation && (
              <p className="text-sm text-blue-600">
                Reservation: {tableReservation.guestName} ({tableReservation.numberOfGuests} guests)
              </p>
            )}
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
            {errors.items && <p className="text-sm text-red-500">{errors.items.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="specialInstructions">Special Instructions</Label>
            <Textarea id="specialInstructions" rows={3} {...register('specialInstructions')} />
          </div>

          <div className="bg-gray-50 p-4 rounded">
            <div className="flex justify-between text-sm">
              <span>Subtotal:</span>
              <span>{formatCurrency(calculateTotal().subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Tax ({selectedHotel?.taxConfig?.vat || 0}%):</span>
              <span>{formatCurrency(calculateTotal().tax)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Service Charge ({selectedHotel?.taxConfig?.serviceCharge || 0}%):</span>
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
