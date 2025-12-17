'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Banknote,
  CreditCard,
  Home
} from 'lucide-react';
import { useOrders } from '@/hooks/useOrders';
import { Order, OrderStatus, PaymentMethod } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { OrderDetailsDialog } from '@/components/orders/OrderDetailsDialog';

const statusColors: Record<OrderStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  preparing: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-red-100 text-red-800 border-red-200',
};

const statusIcons: Record<OrderStatus, React.ReactNode> = {
  pending: <Clock className="h-4 w-4" />,
  preparing: <Package className="h-4 w-4" />,
  completed: <CheckCircle2 className="h-4 w-4" />,
  cancelled: <XCircle className="h-4 w-4" />,
};

const paymentIcons: Record<PaymentMethod, React.ReactNode> = {
  cash: <Banknote className="h-4 w-4" />,
  card: <CreditCard className="h-4 w-4" />,
  charge_to_room: <Home className="h-4 w-4" />,
};

export default function OrdersPage() {
  const { orders, loading } = useOrders();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const handleViewOrder = (order: Order) => {
    setSelectedOrder(order);
    setDetailsOpen(true);
  };

  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === 'pending' || o.status === 'preparing').length,
    completed: orders.filter(o => o.status === 'completed').length,
    revenue: orders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (o.total || (o as Order & { totalAmount?: number }).totalAmount || 0), 0),
  };

  // Sort orders: newest first
  const sortedOrders = [...orders].sort((a, b) => {
    const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
    const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
    return dateB - dateA;
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Orders</h1>
          <p className="text-gray-600 mt-1">View and manage all POS orders</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Orders</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Orders</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{formatCurrency(stats.revenue)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Orders List */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              Loading orders...
            </CardContent>
          </Card>
        ) : sortedOrders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Package className="h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Orders Yet</h3>
              <p className="text-gray-600">Orders will appear here once created from the POS</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sortedOrders.map((order) => (
              <Card key={order.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-5 gap-4">
                      {/* Order Info */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Order ID</p>
                        <p className="font-mono text-sm font-semibold">
                          #{order.id.substring(0, 8).toUpperCase()}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {order.createdAt.toLocaleTimeString()} - {order.createdAt.toLocaleDateString()}
                        </p>
                      </div>

                      {/* Items */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Items</p>
                        <p className="font-semibold">
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                        </p>
                        <p className="text-xs text-gray-600 mt-1 line-clamp-1">
                          {order.items.slice(0, 2).map(i => i.name).join(', ')}
                          {order.items.length > 2 && '...'}
                        </p>
                      </div>

                      {/* Room/Payment */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Payment</p>
                        <div className="flex items-center gap-1">
                          {paymentIcons[order.paymentMethod]}
                          <span className="font-medium capitalize">{order.paymentMethod.replace('_', ' ')}</span>
                        </div>
                        {order.bookingId && (
                          <p className="text-xs text-blue-600 mt-1">Room charge</p>
                        )}
                      </div>

                      {/* Amount */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Amount</p>
                        <p className="text-lg font-bold text-green-600">
                          {formatCurrency(order.total || (order as Order & { totalAmount?: number }).totalAmount || 0)}
                        </p>
                        <Badge 
                          variant="outline" 
                          className={`mt-1 ${
                            order.paymentMethod === 'cash' || order.paymentMethod === 'card'
                              ? 'bg-green-50 text-green-700 border-green-200' 
                              : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                          }`}
                        >
                          {order.paymentMethod === 'cash' || order.paymentMethod === 'card' ? 'Paid' : 'Charged to Room'}
                        </Badge>
                      </div>

                      {/* Status */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Status</p>
                        <Badge className={statusColors[order.status]} variant="outline">
                          <span className="flex items-center gap-1">
                            {statusIcons[order.status]}
                            {order.status}
                          </span>
                        </Badge>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleViewOrder(order)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Order Details Dialog */}
      {selectedOrder && (
        <OrderDetailsDialog
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
          order={selectedOrder}
        />
      )}
    </DashboardLayout>
  );
}
