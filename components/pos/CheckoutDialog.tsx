'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Banknote, CreditCard, Home, Loader2 } from 'lucide-react';
import { useCartStore } from '@/stores/cartStore';
import { useOrders } from '@/hooks/useOrders';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { PaymentMethod } from '@/types';

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CheckoutDialog({ open, onOpenChange }: CheckoutDialogProps) {
  const { items, getTotal, clearCart } = useCartStore();
  const { createOrder } = useOrders();
  const { bookings, updateBooking } = useBookings();
  const { rooms } = useRooms();
  const { selectedHotel } = useHotelStore();
  const { user } = useAuth();
  
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const total = getTotal();
  const cashAmount = parseFloat(cashReceived) || 0;
  const change = cashAmount - total;

  // Filter active bookings (checked in)
  const activeBookings = bookings.filter(b => b.status === 'checked_in');

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setPaymentMethod('cash');
      setSelectedBookingId('');
      setCashReceived('');
    }
  }, [open]);

  const handleSubmit = async () => {
    if (paymentMethod === 'charge_to_room' && !selectedBookingId) {
      toast.error('Please select a room');
      return;
    }

    if (paymentMethod === 'cash' && cashAmount < total) {
      toast.error('Cash received is less than total');
      return;
    }

    setSubmitting(true);
    try {
      // Get room information for the order
      let roomNumber = undefined;
      let bookingId = undefined;

      if (paymentMethod === 'charge_to_room') {
        bookingId = selectedBookingId;
        const booking = bookings.find(b => b.id === selectedBookingId);
        if (booking) {
          const room = rooms.find(r => r.id === booking.roomId);
          roomNumber = room?.number;
        }
      }

      // Calculate tax and service charge
      const taxRate = selectedHotel?.taxConfig?.vat || 0;
      const serviceChargeRate = selectedHotel?.taxConfig?.serviceCharge || 0;
      
      const subtotal = total;
      const tax = (subtotal * taxRate) / 100;
      const serviceCharge = (subtotal * serviceChargeRate) / 100;
      const totalWithTaxes = subtotal + tax + serviceCharge;

      // Create the order with proper field names
      await createOrder({
        hotelId: '', // Will be set by hook
        items,
        subtotal,
        tax,
        serviceCharge,
        total: totalWithTaxes,
        paymentMethod,
        status: 'pending',
        createdBy: user?.uid || '',
        ...(bookingId && { bookingId }),
      });

      // If charged to room, update booking balance
      if (paymentMethod === 'charge_to_room' && selectedBookingId) {
        const booking = bookings.find(b => b.id === selectedBookingId);
        if (booking) {
          await updateBooking(selectedBookingId, {
            paidAmount: booking.paidAmount,
            balance: booking.balance + totalWithTaxes,
          });
        }
      }

      toast.success(
        paymentMethod === 'charge_to_room' 
          ? `Order charged to Room ${roomNumber}` 
          : 'Order completed successfully'
      );
      
      clearCart();
      onOpenChange(false);
    } catch (error) {
      console.error('Checkout error:', error);
      toast.error('Failed to complete order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Checkout</DialogTitle>
          <DialogDescription>
            Select payment method and complete the order
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Order Summary */}
          <div className="bg-gray-50 p-4 rounded-lg space-y-2">
            <h3 className="font-semibold mb-2">Order Summary</h3>
            {items.map((item) => (
              <div key={item.productId} className="flex justify-between text-sm">
                <span>{item.quantity}x {item.name}</span>
                <span>{formatCurrency(item.subtotal)}</span>
              </div>
            ))}
            <Separator />
            <div className="flex justify-between font-bold text-lg">
              <span>Total:</span>
              <span className="text-green-600">{formatCurrency(total)}</span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-3">
            <Label>Payment Method</Label>
            <RadioGroup value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentMethod)}>
              <div className="flex items-center space-x-2 border p-3 rounded-lg cursor-pointer hover:bg-gray-50">
                <RadioGroupItem value="cash" id="cash" />
                <Label htmlFor="cash" className="flex items-center gap-2 cursor-pointer flex-1">
                  <Banknote className="h-4 w-4" />
                  <span>Cash</span>
                </Label>
              </div>
              
              <div className="flex items-center space-x-2 border p-3 rounded-lg cursor-pointer hover:bg-gray-50">
                <RadioGroupItem value="card" id="card" />
                <Label htmlFor="card" className="flex items-center gap-2 cursor-pointer flex-1">
                  <CreditCard className="h-4 w-4" />
                  <span>Credit/Debit Card</span>
                </Label>
              </div>
              
              <div className="flex items-center space-x-2 border p-3 rounded-lg cursor-pointer hover:bg-gray-50 bg-blue-50 border-blue-200">
                <RadioGroupItem value="charge_to_room" id="room" />
                <Label htmlFor="room" className="flex items-center gap-2 cursor-pointer flex-1">
                  <Home className="h-4 w-4 text-blue-600" />
                  <span className="text-blue-600 font-medium">Charge to Room</span>
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Cash Payment Details */}
          {paymentMethod === 'cash' && (
            <div className="space-y-3 bg-blue-50 p-4 rounded-lg">
              <div className="space-y-2">
                <Label htmlFor="cashReceived">Cash Received</Label>
                <Input
                  id="cashReceived"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  className="text-lg"
                />
              </div>
              {cashAmount > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Total:</span>
                    <span className="font-medium">{formatCurrency(total)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Cash Received:</span>
                    <span className="font-medium">{formatCurrency(cashAmount)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-lg">
                    <span className="font-semibold">Change:</span>
                    <span className={`font-bold ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(Math.abs(change))}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Room Selection for Charge to Room */}
          {paymentMethod === 'charge_to_room' && (
            <div className="space-y-3 bg-blue-50 p-4 rounded-lg">
              <Label htmlFor="room-select">Select Guest Room *</Label>
              {activeBookings.length === 0 ? (
                <div className="text-sm text-gray-600 p-3 bg-yellow-50 border border-yellow-200 rounded">
                  No active guests (checked-in) available. Please check in a guest first.
                </div>
              ) : (
                <Select value={selectedBookingId} onValueChange={setSelectedBookingId}>
                  <SelectTrigger id="room-select">
                    <SelectValue placeholder="Select a room" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeBookings.map((booking) => {
                      const room = rooms.find(r => r.id === booking.roomId);
                      return (
                        <SelectItem key={booking.id} value={booking.id}>
                          Room {room?.number} - {booking.guestDetails.name}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              )}
              {selectedBookingId && (
                <div className="text-sm text-blue-600 mt-2">
                  ℹ️ This amount will be added to the guest&apos;s folio and will be paid at checkout.
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || (paymentMethod === 'charge_to_room' && activeBookings.length === 0)}
          >
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {paymentMethod === 'charge_to_room' ? 'Charge to Room' : 'Complete Payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
