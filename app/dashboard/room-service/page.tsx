'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Edit, Trash2, Coffee, Search } from 'lucide-react';
import { useRoomServiceMenu } from '@/hooks/useRoomServiceMenu';
import { useRoomServiceOrders } from '@/hooks/useRoomServiceOrders';
import { RoomServiceMenuItem, RoomServiceOrder, RoomServiceOrderStatus } from '@/types';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { MenuItemFormDialog } from '@/components/room-service/MenuItemFormDialog';
import { OrderFormDialog } from '@/components/room-service/OrderFormDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';

const statusColors: Record<RoomServiceOrderStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-blue-100 text-blue-800',
  preparing: 'bg-orange-100 text-orange-800',
  out_for_delivery: 'bg-purple-100 text-purple-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function RoomServicePage() {
  const { menuItems, loading: menuLoading, deleteMenuItem } = useRoomServiceMenu();
  const { orders, loading: ordersLoading, updateOrderStatus, deleteOrder } = useRoomServiceOrders();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('menu');
  const [isMenuItemDialogOpen, setIsMenuItemDialogOpen] = useState(false);
  const [isOrderDialogOpen, setIsOrderDialogOpen] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState<RoomServiceMenuItem | null>(null);
  const [editingOrder, setEditingOrder] = useState<RoomServiceOrder | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'menu' | 'order', id: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      if (itemToDelete.type === 'menu') {
        await deleteMenuItem(itemToDelete.id);
        toast.success('Menu item deleted');
      } else {
        await deleteOrder(itemToDelete.id);
        toast.success('Order deleted');
      }
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleStatusUpdate = async (orderId: string, status: RoomServiceOrderStatus) => {
    try {
      // Pass deliveredBy when marking as delivered
      const deliveredBy = status === 'delivered' ? user?.uid : undefined;
      await updateOrderStatus(orderId, status, deliveredBy);
      toast.success('Order status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  const filteredMenuItems = menuItems.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredOrders = orders.filter(order =>
    order.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.roomNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    totalMenuItems: menuItems.length,
    availableItems: menuItems.filter(m => m.available).length,
    totalOrders: orders.length,
    pendingOrders: orders.filter(o => o.status === 'pending' || o.status === 'preparing').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Room Service</h1>
            <p className="text-gray-600 mt-1">Manage menu and orders</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Menu Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalMenuItems}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.availableItems}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Orders</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalOrders}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.pendingOrders}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="menu">Menu</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
          </TabsList>

          <TabsContent value="menu" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Menu Items</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search menu..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingMenuItem(null);
                      setIsMenuItemDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Item
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {menuLoading ? (
                  <div className="text-center py-12">Loading menu...</div>
                ) : filteredMenuItems.length === 0 ? (
                  <div className="text-center py-12">
                    <Coffee className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No menu items found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Available</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMenuItems.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell className="capitalize">{item.category}</TableCell>
                          <TableCell>{formatCurrency(item.price)}</TableCell>
                          <TableCell>
                            <Badge variant={item.available ? 'default' : 'secondary'}>
                              {item.available ? 'Yes' : 'No'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => {
                                setEditingMenuItem(item);
                                setIsMenuItemDialogOpen(true);
                              }}>
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600"
                                onClick={() => {
                                  setItemToDelete({ type: 'menu', id: item.id });
                                  setDeleteDialogOpen(true);
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Orders</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search orders..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingOrder(null);
                      setIsOrderDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      New Order
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {ordersLoading ? (
                  <div className="text-center py-12">Loading orders...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No orders found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Guest</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOrders.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="font-medium">{order.guestName}</TableCell>
                          <TableCell>{order.roomNumber}</TableCell>
                          <TableCell>{order.items.length} items</TableCell>
                          <TableCell>{formatCurrency(order.total)}</TableCell>
                          <TableCell>
                            <Badge className={statusColors[order.status]} variant="outline">
                              {order.status.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {order.status === 'pending' && (
                                <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(order.id, 'confirmed')}>
                                  Confirm
                                </Button>
                              )}
                              {order.status === 'confirmed' && (
                                <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(order.id, 'preparing')}>
                                  Start Preparing
                                </Button>
                              )}
                              {order.status === 'preparing' && (
                                <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(order.id, 'out_for_delivery')}>
                                  Out for Delivery
                                </Button>
                              )}
                              {order.status === 'out_for_delivery' && (
                                <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(order.id, 'delivered')}>
                                  Mark Delivered
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <MenuItemFormDialog
        open={isMenuItemDialogOpen}
        onOpenChange={(open) => {
          setIsMenuItemDialogOpen(open);
          if (!open) setEditingMenuItem(null);
        }}
        menuItem={editingMenuItem}
      />

      <OrderFormDialog
        open={isOrderDialogOpen}
        onOpenChange={(open) => {
          setIsOrderDialogOpen(open);
          if (!open) setEditingOrder(null);
        }}
        order={editingOrder}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this {itemToDelete?.type === 'menu' ? 'menu item' : 'order'}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setItemToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
