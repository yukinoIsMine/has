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
import { PurchaseOrder, ProcurementPaymentMethod } from '@/types';
import { usePurchaseOrders } from '@/hooks/usePurchaseOrders';
import { useQuotations } from '@/hooks/useQuotations';
import { toast } from 'sonner';
import { Loader2, Receipt } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const purchaseOrderSchema = z.object({
  paymentMethod: z.enum(['cash', 'cash_on_delivery', 'credit_7_days', 'credit_15_days', 'credit_30_days', 'other']),
  paymentTerms: z.string().min(1, 'Payment terms are required'),
  deliveryDate: z.string().optional(),
  deliveryAddress: z.string().optional(),
  deliveryAddressMyanmar: z.string().optional(),
  notes: z.string().optional(),
  notesMyanmar: z.string().optional(),
});

type PurchaseOrderFormData = z.infer<typeof purchaseOrderSchema>;

interface PurchaseOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchaseOrder: PurchaseOrder | null;
  quotationRequestId?: string;
  selectedQuotationId?: string;
  onSuccess?: () => void;
  onCreateGRN?: (poId: string) => void;
}

export function PurchaseOrderDialog({ 
  open, 
  onOpenChange, 
  purchaseOrder, 
  quotationRequestId,
  selectedQuotationId,
  onSuccess,
  onCreateGRN
}: PurchaseOrderDialogProps) {
  const { createPurchaseOrder, updatePurchaseOrder, approvePurchaseOrder, signPurchaseOrder, loading } = usePurchaseOrders();
  const { getQuotationRequestById, getVendorQuotations } = useQuotations();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<PurchaseOrderFormData>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: {
      paymentMethod: 'cash',
      paymentTerms: '',
      deliveryDate: '',
      deliveryAddress: '',
      deliveryAddressMyanmar: '',
      notes: '',
      notesMyanmar: '',
    },
  });

  useEffect(() => {
    if (purchaseOrder) {
      setValue('paymentMethod', purchaseOrder.paymentMethod);
      setValue('paymentTerms', purchaseOrder.paymentTerms);
      setValue('deliveryDate', purchaseOrder.deliveryDate?.toISOString().split('T')[0] || '');
      setValue('deliveryAddress', purchaseOrder.deliveryAddress || '');
      setValue('deliveryAddressMyanmar', purchaseOrder.deliveryAddressMyanmar || '');
      setValue('notes', purchaseOrder.notes || '');
      setValue('notesMyanmar', purchaseOrder.notesMyanmar || '');
    } else {
      reset();
    }
  }, [purchaseOrder, setValue, reset]);

  const onSubmit = async (data: PurchaseOrderFormData) => {
    if (!quotationRequestId || !selectedQuotationId) {
      toast.error('Quotation request and selected quotation are required');
      return;
    }

    try {
      setIsSubmitting(true);
      const qr = await getQuotationRequestById(quotationRequestId);
      if (!qr) {
        toast.error('Quotation request not found');
        return;
      }

      const quotes = await getVendorQuotations(quotationRequestId);
      const selectedQuote = quotes.find(q => q.id === selectedQuotationId);

      if (!selectedQuote) {
        toast.error('Selected quotation not found');
        return;
      }

      const poData = {
        quotationRequestId: qr.id,
        selectedQuotationId: selectedQuote.id,
        purchaseRequisitionId: qr.purchaseRequisitionId,
        items: selectedQuote.items.map(item => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unit: 'units',
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
        })),
        vendor: selectedQuote.vendor,
        subtotal: selectedQuote.subtotal,
        tax: selectedQuote.tax ?? 0, // Default to 0 if undefined
        total: selectedQuote.total,
        paymentMethod: data.paymentMethod as ProcurementPaymentMethod,
        paymentTerms: data.paymentTerms,
        deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : undefined,
        deliveryAddress: data.deliveryAddress || undefined,
        deliveryAddressMyanmar: data.deliveryAddressMyanmar || undefined,
        notes: data.notes || undefined,
        notesMyanmar: data.notesMyanmar || undefined,
      };

      if (purchaseOrder) {
        await updatePurchaseOrder(purchaseOrder.id, poData);
        toast.success('Purchase order updated successfully');
      } else {
        await createPurchaseOrder(poData);
        toast.success('Purchase order created successfully');
      }
      onOpenChange(false);
      reset();
      onSuccess?.();
    } catch (err) {
      console.error('Error creating/updating purchase order:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(purchaseOrder ? 'Failed to update purchase order' : `Failed to create purchase order: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!purchaseOrder) return;
    try {
      await approvePurchaseOrder(purchaseOrder.id);
      toast.success('Purchase order approved');
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to approve purchase order: ${errorMessage}`);
    }
  };

  const handleCreateGRN = () => {
    if (!purchaseOrder) return;
    if (onCreateGRN) {
      onCreateGRN(purchaseOrder.id);
    }
  };

  const handleSign = async () => {
    if (!purchaseOrder) return;
    try {
      await signPurchaseOrder(purchaseOrder.id);
      toast.success('Purchase order signed');
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to sign purchase order: ${errorMessage}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{purchaseOrder ? `Purchase Order: ${purchaseOrder.poNumber}` : 'Create Purchase Order'}</DialogTitle>
          <DialogDescription>
            {purchaseOrder ? 'View and manage purchase order details' : 'Create purchase order from selected quotation'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method *</Label>
              <Select
                value={watch('paymentMethod')}
                onValueChange={(value) => setValue('paymentMethod', value as ProcurementPaymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="cash_on_delivery">Cash on Delivery</SelectItem>
                  <SelectItem value="credit_7_days">7-Day Credit</SelectItem>
                  <SelectItem value="credit_15_days">15-Day Credit</SelectItem>
                  <SelectItem value="credit_30_days">30-Day Credit</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="deliveryDate">Delivery Date</Label>
              <Input
                id="deliveryDate"
                type="date"
                {...register('deliveryDate')}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentTerms">Payment Terms *</Label>
            <Textarea
              id="paymentTerms"
              placeholder="e.g., Cash on delivery, 7-day credit terms..."
              rows={2}
              {...register('paymentTerms')}
            />
            {errors.paymentTerms && (
              <p className="text-sm text-red-500">{errors.paymentTerms.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="deliveryAddress">Delivery Address (English)</Label>
            <Textarea
              id="deliveryAddress"
              placeholder="Delivery address in English..."
              rows={2}
              {...register('deliveryAddress')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="deliveryAddressMyanmar">Delivery Address (Myanmar)</Label>
            <Textarea
              id="deliveryAddressMyanmar"
              placeholder="Delivery address in Myanmar..."
              rows={2}
              {...register('deliveryAddressMyanmar')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (English)</Label>
            <Textarea
              id="notes"
              placeholder="Additional notes in English..."
              rows={3}
              {...register('notes')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notesMyanmar">Notes (Myanmar)</Label>
            <Textarea
              id="notesMyanmar"
              placeholder="Additional notes in Myanmar..."
              rows={3}
              {...register('notesMyanmar')}
            />
          </div>

          {purchaseOrder && (
            <div className="bg-gray-50 p-4 rounded-lg space-y-2">
              <p className="text-sm font-medium">Total Amount: {formatCurrency(purchaseOrder.total)}</p>
              <p className="text-sm">Status: {purchaseOrder.status}</p>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            {purchaseOrder && purchaseOrder.status === 'draft' && (
              <>
                <Button
                  type="button"
                  onClick={handleApprove}
                  disabled={loading}
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Approve
                </Button>
                <Button
                  type="button"
                  onClick={handleSign}
                  disabled={loading}
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign
                </Button>
              </>
            )}
            {purchaseOrder && purchaseOrder.status === 'approved' && onCreateGRN && (
              <Button
                type="button"
                onClick={handleCreateGRN}
                className="bg-green-600 hover:bg-green-700"
              >
                <Receipt className="h-4 w-4 mr-2" />
                Create Goods Receipt Note
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting || loading}
            >
              Cancel
            </Button>
            {!purchaseOrder && (
              <Button type="submit" disabled={isSubmitting || loading}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Purchase Order
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

