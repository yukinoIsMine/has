'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Room, Product } from '@/types';
import { useMiniBar } from '@/hooks/useMiniBar';
import { useInventory } from '@/hooks/useInventory';
import { useBookings } from '@/hooks/useBookings';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils';
import { Loader2, Plus, Minus, ShoppingCart, History, Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuthStore } from '@/stores/authStore';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MiniBarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: Room | null;
}

export function MiniBarDialog({ open, onOpenChange, room }: MiniBarDialogProps) {
  const { user } = useAuthStore();
  const { miniBarItems, consumptionHistory, stockMiniBar, recordConsumption, getMiniBarItems } = useMiniBar(room?.id);
  const { products } = useInventory();
  const { bookings } = useBookings();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('current');

  // Stock mini-bar state
  const [stockItems, setStockItems] = useState<{ productId: string; quantity: number }[]>([]);

  // Consumption state
  const [consumeItems, setConsumeItems] = useState<{ productId: string; quantity: number }[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<string>('none');

  // Filter products suitable for mini-bar (food, beverage, alcohol)
  const miniBarProducts = products.filter(p => 
    p.category === 'food' || p.category === 'beverage' || p.category === 'alcohol'
  );

  // Get current booking for the room
  const currentBooking = room ? bookings.find(b => 
    b.roomId === room.id && b.status === 'checked_in'
  ) : null;

  useEffect(() => {
    if (currentBooking) {
      setSelectedBooking(currentBooking.id);
    } else {
      setSelectedBooking('none');
    }
  }, [currentBooking]);

  const handleStockMiniBar = async () => {
    if (!room || stockItems.length === 0) return;

    const itemsToStock = stockItems
      .filter(item => item.quantity > 0)
      .map(item => {
        const product = products.find(p => p.id === item.productId);
        if (!product) throw new Error('Product not found');
        return {
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          price: product.price,
        };
      });

    if (itemsToStock.length === 0) {
      toast.error('Please add items to stock');
      return;
    }

    setLoading(true);
    try {
      await stockMiniBar(room.id, itemsToStock);
      toast.success('Mini-bar stocked successfully');
      setStockItems([]);
      setActiveTab('current');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to stock mini-bar');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordConsumption = async () => {
    if (!room || consumeItems.length === 0) return;

    const itemsToConsume = consumeItems
      .filter(item => item.quantity > 0)
      .map(item => {
        const miniBarItem = miniBarItems.find(p => p.productId === item.productId);
        if (!miniBarItem) throw new Error('Item not found in mini-bar');
        return {
          productId: miniBarItem.productId,
          productName: miniBarItem.productName,
          quantity: item.quantity,
          price: miniBarItem.price,
        };
      });

    if (itemsToConsume.length === 0) {
      toast.error('Please add items to record');
      return;
    }

    if (!user) {
      toast.error('User not authenticated');
      return;
    }

    setLoading(true);
    try {
      await recordConsumption(
        room.id, 
        selectedBooking && selectedBooking !== 'none' ? selectedBooking : undefined, 
        itemsToConsume,
        user.uid
      );
      toast.success(selectedBooking && selectedBooking !== 'none'
        ? 'Consumption recorded and charged to booking' 
        : 'Consumption recorded'
      );
      setConsumeItems([]);
      setActiveTab('current');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to record consumption');
    } finally {
      setLoading(false);
    }
  };

  const updateStockQuantity = (productId: string, delta: number) => {
    setStockItems(prev => {
      const existing = prev.find(item => item.productId === productId);
      if (existing) {
        const newQuantity = Math.max(0, existing.quantity + delta);
        if (newQuantity === 0) {
          return prev.filter(item => item.productId !== productId);
        }
        return prev.map(item => 
          item.productId === productId ? { ...item, quantity: newQuantity } : item
        );
      } else if (delta > 0) {
        return [...prev, { productId, quantity: delta }];
      }
      return prev;
    });
  };

  const updateConsumeQuantity = (productId: string, delta: number) => {
    setConsumeItems(prev => {
      const existing = prev.find(item => item.productId === productId);
      const miniBarItem = miniBarItems.find(p => p.productId === productId);
      const maxQuantity = miniBarItem?.quantity || 0;

      if (existing) {
        const newQuantity = Math.max(0, Math.min(maxQuantity, existing.quantity + delta));
        if (newQuantity === 0) {
          return prev.filter(item => item.productId !== productId);
        }
        return prev.map(item => 
          item.productId === productId ? { ...item, quantity: newQuantity } : item
        );
      } else if (delta > 0 && maxQuantity > 0) {
        return [...prev, { productId, quantity: 1 }];
      }
      return prev;
    });
  };

  const getStockQuantity = (productId: string) => {
    return stockItems.find(item => item.productId === productId)?.quantity || 0;
  };

  const getConsumeQuantity = (productId: string) => {
    return consumeItems.find(item => item.productId === productId)?.quantity || 0;
  };

  const needsRestock = miniBarItems.length === 0 || 
    miniBarItems.every(item => item.quantity < 2);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Mini-bar Management - Room {room?.number}</DialogTitle>
          <DialogDescription>
            Manage in-room refreshments inventory and guest consumption
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="current" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Current Stock
            </TabsTrigger>
            <TabsTrigger value="stock" className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Stock Items
            </TabsTrigger>
            <TabsTrigger value="consume" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              Record Consumption
            </TabsTrigger>
          </TabsList>

          {/* Current Stock Tab */}
          <TabsContent value="current" className="flex-1 overflow-hidden">
            <ScrollArea className="h-[400px] pr-4">
              {needsRestock && (
                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <p className="text-sm text-yellow-800 font-medium">
                    ⚠️ Mini-bar needs restocking
                  </p>
                </div>
              )}

              {miniBarItems.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Mini-bar is Empty</h3>
                  <p className="text-gray-600 mb-4">Stock items to get started</p>
                  <Button onClick={() => setActiveTab('stock')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Stock Mini-bar
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {miniBarItems.map((item) => (
                    <div key={item.productId} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{item.productName}</h4>
                        <p className="text-sm text-gray-600">{formatCurrency(item.price)} each</p>
                        {item.lastRestocked && (
                          <p className="text-xs text-gray-500 mt-1">
                            Last restocked: {new Date(item.lastRestocked).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <Badge variant={item.quantity < 2 ? 'destructive' : 'default'}>
                        {item.quantity} in stock
                      </Badge>
                    </div>
                  ))}
                </div>
              )}

              {/* Consumption History */}
              {consumptionHistory.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <History className="h-5 w-5" />
                    Recent Consumption
                  </h3>
                  <div className="space-y-2">
                    {consumptionHistory.slice(0, 5).map((consumption) => (
                      <div key={consumption.id} className="p-3 bg-gray-50 rounded-lg text-sm">
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-medium">
                            {new Date(consumption.createdAt).toLocaleString()}
                          </span>
                          <span className="font-bold">{formatCurrency(consumption.totalAmount)}</span>
                        </div>
                        <div className="text-gray-600">
                          {consumption.items.map((item, idx) => (
                            <div key={idx}>
                              {item.quantity}x {item.productName}
                            </div>
                          ))}
                        </div>
                        {consumption.bookingId && (
                          <Badge variant="outline" className="mt-2">Charged to booking</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* Stock Items Tab */}
          <TabsContent value="stock" className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 pr-4">
              <div className="space-y-3">
                {miniBarProducts.map((product) => {
                  const stockQty = getStockQuantity(product.id);
                  return (
                    <div key={product.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{product.name}</h4>
                        <p className="text-sm text-gray-600">
                          {formatCurrency(product.price)} • Stock: {product.stock}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStockQuantity(product.id, -1)}
                          disabled={stockQty === 0}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center font-medium">{stockQty}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStockQuantity(product.id, 1)}
                          disabled={product.stock === 0}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
            <div className="mt-4 pt-4 border-t flex justify-end gap-2">
              <Button variant="outline" onClick={() => setActiveTab('current')}>
                Cancel
              </Button>
              <Button onClick={handleStockMiniBar} disabled={loading || stockItems.length === 0}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Stock Mini-bar
              </Button>
            </div>
          </TabsContent>

          {/* Record Consumption Tab */}
          <TabsContent value="consume" className="flex-1 overflow-hidden flex flex-col">
            <div className="mb-4">
              <Label>Charge to Booking (Optional)</Label>
              <Select value={selectedBooking} onValueChange={setSelectedBooking}>
                <SelectTrigger>
                  <SelectValue placeholder="No booking selected" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No booking (separate charge)</SelectItem>
                  {currentBooking && (
                    <SelectItem value={currentBooking.id}>
                      Current Guest: {currentBooking.guestDetails.name}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <ScrollArea className="flex-1 pr-4">
              <div className="space-y-3">
                {miniBarItems.length === 0 ? (
                  <p className="text-center text-gray-600 py-8">
                    Mini-bar is empty. Stock items first.
                  </p>
                ) : (
                  miniBarItems.map((item) => {
                    const consumeQty = getConsumeQuantity(item.productId);
                    return (
                      <div key={item.productId} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex-1">
                          <h4 className="font-medium">{item.productName}</h4>
                          <p className="text-sm text-gray-600">
                            {formatCurrency(item.price)} • Available: {item.quantity}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateConsumeQuantity(item.productId, -1)}
                            disabled={consumeQty === 0}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <span className="w-8 text-center font-medium">{consumeQty}</span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateConsumeQuantity(item.productId, 1)}
                            disabled={consumeQty >= item.quantity}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
            <div className="mt-4 pt-4 border-t">
              <div className="flex justify-between items-center mb-4">
                <span className="font-semibold">Total:</span>
                <span className="text-xl font-bold">
                  {formatCurrency(
                    consumeItems.reduce((sum, item) => {
                      const miniBarItem = miniBarItems.find(p => p.productId === item.productId);
                      return sum + (miniBarItem?.price || 0) * item.quantity;
                    }, 0)
                  )}
                </span>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setActiveTab('current')}>
                  Cancel
                </Button>
                <Button onClick={handleRecordConsumption} disabled={loading || consumeItems.length === 0}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Record Consumption
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}


