'use client';

import { useEffect, useState } from 'react';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { FitnessAccess, PaymentMethod } from '@/types';
import { useFitnessAccess } from '@/hooks/useFitnessAccess';
import { toast } from 'sonner';
import { Loader2, Banknote, CreditCard, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface FitnessPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  access: FitnessAccess | null;
}

export function FitnessPaymentDialog({ open, onOpenChange, access }: FitnessPaymentDialogProps) {
  const { processPayment, loading } = useFitnessAccess();
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const total = access?.price || 0;
  const cashAmount = parseFloat(cashReceived) || 0;
  const change = cashAmount - total;

  useEffect(() => {
    if (open && access) {
      setPaymentMethod('cash');
      setCashReceived('');
    }
  }, [open, access]);

  const handleSubmit = async () => {
    if (!access) {
      toast.error('Access record not found');
      return;
    }

    if (total === 0) {
      toast.error('No payment required');
      return;
    }

    if (paymentMethod === 'cash' && cashAmount < total) {
      toast.error('Cash received is less than total');
      return;
    }

    setSubmitting(true);
    try {
      await processPayment(access.id, paymentMethod);
      toast.success('Payment processed successfully');
      onOpenChange(false);
    } catch (error) {
      console.error('Payment error:', error);
      toast.error('Failed to process payment');
    } finally {
      setSubmitting(false);
    }
  };

  if (!access) {
    return null;
  }

  if (total === 0) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>No Payment Required</DialogTitle>
            <DialogDescription>
              This access record does not require payment
            </DialogDescription>
          </DialogHeader>
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="flex items-center gap-2 text-green-700">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">No payment needed for this access</span>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Process Payment</DialogTitle>
          <DialogDescription>
            Complete payment for fitness center access
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Access Summary */}
          <div className="bg-gray-50 p-4 rounded-lg space-y-2">
            <h3 className="font-semibold mb-2">Access Summary</h3>
            <div className="flex justify-between text-sm">
              <span>Guest:</span>
              <span className="font-medium">{access.guestName}</span>
            </div>
            {access.guestRoomNumber && (
              <div className="flex justify-between text-sm">
                <span>Room:</span>
                <span>{access.guestRoomNumber}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span>Access Type:</span>
              <span className="capitalize">{access.accessType.replace('_', ' ')}</span>
            </div>
            <div className="border-t pt-2 mt-2">
              <div className="flex justify-between font-bold text-lg">
                <span>Total:</span>
                <span className="text-green-600">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-3">
            <Label>Payment Method *</Label>
            <RadioGroup 
              value={paymentMethod} 
              onValueChange={(value) => setPaymentMethod(value as 'cash' | 'card')}
            >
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
            </RadioGroup>
          </div>

          {/* Cash Payment Details */}
          {paymentMethod === 'cash' && (
            <div className="space-y-2">
              <Label htmlFor="cashReceived">Amount Received *</Label>
              <Input
                id="cashReceived"
                type="number"
                step="0.01"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder="0.00"
                disabled={submitting}
              />
              {cashAmount >= total && (
                <div className="bg-green-50 p-3 rounded-lg">
                  <div className="flex justify-between text-sm">
                    <span>Change:</span>
                    <span className="font-semibold text-green-600">{formatCurrency(change)}</span>
                  </div>
                </div>
              )}
              {cashAmount > 0 && cashAmount < total && (
                <p className="text-sm text-red-500">
                  Need {formatCurrency(total - cashAmount)} more
                </p>
              )}
            </div>
          )}

          {/* Card Payment Confirmation */}
          {paymentMethod === 'card' && (
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-center gap-2 text-blue-700">
                <CreditCard className="h-5 w-5" />
                <span className="font-medium">Card payment will be processed</span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              submitting || 
              (paymentMethod === 'cash' && cashAmount < total)
            }
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Complete Payment
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
