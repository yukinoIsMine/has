'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Printer,
  Banknote,
  CreditCard,
  Home,
  Clock,
  Package
} from 'lucide-react';
import { Order, OrderStatus, PaymentMethod } from '@/types';
import { useOrders } from '@/hooks/useOrders';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

interface OrderDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: Order;
}

const statusColors: Record<OrderStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  preparing: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-red-100 text-red-800 border-red-200',
};

const paymentIcons: Record<PaymentMethod, React.ReactNode> = {
  cash: <Banknote className="h-4 w-4" />,
  card: <CreditCard className="h-4 w-4" />,
  charge_to_room: <Home className="h-4 w-4" />,
};

export function OrderDetailsDialog({ open, onOpenChange, order }: OrderDetailsDialogProps) {
  const { updateOrderStatus } = useOrders();

  const handleStatusChange = async (newStatus: OrderStatus) => {
    try {
      await updateOrderStatus(order.id, newStatus);
      toast.success(`Order marked as ${newStatus}`);
      onOpenChange(false);
    } catch {
      toast.error('Failed to update order status');
    }
  };

  const handlePrint = () => {
    window.print();
    toast.success('Print dialog opened');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto print:shadow-none">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div>
              <DialogTitle className="text-2xl">Order Details</DialogTitle>
              <DialogDescription>
                Order #{order.id.substring(0, 8).toUpperCase()}
              </DialogDescription>
            </div>
            <Badge className={statusColors[order.status]} variant="outline">
              {order.status}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Order Info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-gray-600 flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Date & Time
              </p>
              <p className="font-medium">
                {order.createdAt.toLocaleString('en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-sm text-gray-600 flex items-center gap-2">
                {paymentIcons[order.paymentMethod]}
                Payment Method
              </p>
              <p className="font-medium capitalize">{order.paymentMethod.replace('_', ' ')}</p>
            </div>
          </div>

          {/* Room/Guest Info (if charged to room) */}
          {order.paymentMethod === 'charge_to_room' && order.bookingId && (
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Home className="h-5 w-5 text-blue-600" />
                <h3 className="font-semibold text-blue-900">Charged to Room</h3>
              </div>
              <p className="text-blue-800">Booking ID: {order.bookingId.substring(0, 8).toUpperCase()}</p>
              <p className="text-sm text-blue-600 mt-1">
                This amount has been added to the guest&apos;s folio
              </p>
            </div>
          )}

          {/* Order Items */}
          <div>
            <h3 className="font-semibold text-lg mb-3 flex items-center gap-2">
              <Package className="h-5 w-5" />
              Order Items
            </h3>
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left p-3 text-sm font-medium text-gray-600">Item</th>
                    <th className="text-center p-3 text-sm font-medium text-gray-600">Qty</th>
                    <th className="text-right p-3 text-sm font-medium text-gray-600">Price</th>
                    <th className="text-right p-3 text-sm font-medium text-gray-600">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {order.items.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="p-3">
                        <p className="font-medium">{item.name}</p>
                      </td>
                      <td className="p-3 text-center">{item.quantity}</td>
                      <td className="p-3 text-right">{formatCurrency(item.price)}</td>
                      <td className="p-3 text-right font-medium">{formatCurrency(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Total */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">{formatCurrency(order.subtotal || (order as Order & { totalAmount?: number }).totalAmount || order.total || 0)}</span>
              </div>
              {order.tax > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Tax</span>
                  <span className="font-medium">{formatCurrency(order.tax)}</span>
                </div>
              )}
              {order.serviceCharge > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Service Charge</span>
                  <span className="font-medium">{formatCurrency(order.serviceCharge)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between items-center text-xl">
                <span className="font-bold">Total</span>
                <span className="font-bold text-green-600">{formatCurrency(order.total || (order as Order & { totalAmount?: number }).totalAmount || 0)}</span>
              </div>
              <div className="flex justify-between items-center text-sm pt-2">
                <span className="text-gray-600">Payment Status</span>
                <Badge 
                  variant="outline"
                  className={
                    order.paymentMethod === 'cash' || order.paymentMethod === 'card'
                      ? 'bg-green-50 text-green-700 border-green-200'
                      : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                  }
                >
                  {order.paymentMethod === 'cash' || order.paymentMethod === 'card' ? 'Paid' : 'Charged to Room'}
                </Badge>
              </div>
            </div>
          </div>

          {/* Quick Status Actions */}
          {order.status !== 'completed' && order.status !== 'cancelled' && (
            <div>
              <h3 className="font-semibold mb-3">Quick Actions</h3>
              <div className="flex flex-wrap gap-2">
                {order.status === 'pending' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleStatusChange('preparing')}
                  >
                    Mark as Preparing
                  </Button>
                )}
                {order.status === 'preparing' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-green-50 hover:bg-green-100"
                    onClick={() => handleStatusChange('completed')}
                  >
                    Mark as Completed
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => handleStatusChange('cancelled')}
                >
                  Cancel Order
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="print:hidden">
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print Receipt
          </Button>
          <Button onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
