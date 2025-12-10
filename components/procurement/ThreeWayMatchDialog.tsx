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
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GoodsReceiptNote, PurchaseOrder, ThreeWayMatch } from '@/types';
import { useGoodsReceipts } from '@/hooks/useGoodsReceipts';
import { usePurchaseOrders } from '@/hooks/usePurchaseOrders';
import { toast } from 'sonner';
import { Loader2, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface ThreeWayMatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goodsReceipt: GoodsReceiptNote | null;
  onSuccess?: () => void;
}

export function ThreeWayMatchDialog({ open, onOpenChange, goodsReceipt, onSuccess }: ThreeWayMatchDialogProps) {
  const { performThreeWayMatch, getGoodsReceiptById } = useGoodsReceipts();
  const { getPurchaseOrderById } = usePurchaseOrders();
  const [po, setPO] = useState<PurchaseOrder | null>(null);
  const [invoiceTotal, setInvoiceTotal] = useState<number | undefined>();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [matchStatus, setMatchStatus] = useState<'pending' | 'matched' | 'mismatched'>('pending');
  const [discrepancies, setDiscrepancies] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (goodsReceipt) {
      loadPurchaseOrder();
      setInvoiceTotal(undefined);
      setInvoiceNumber('');
      setMatchStatus('pending');
      setDiscrepancies([]);
    }
  }, [goodsReceipt]);

  const loadPurchaseOrder = async () => {
    if (!goodsReceipt) return;
    try {
      const purchaseOrder = await getPurchaseOrderById(goodsReceipt.purchaseOrderId);
      if (purchaseOrder) {
        setPO(purchaseOrder);
        performMatch(purchaseOrder);
      }
    } catch (err) {
      console.error('Error loading purchase order:', err);
    }
  };

  const performMatch = (purchaseOrder: PurchaseOrder) => {
    if (!goodsReceipt) return;

    const newDiscrepancies: string[] = [];
    let itemsMatch = true;
    let quantitiesMatch = true;
    let pricesMatch = true;

    // Compare GRN with PO
    if (Math.abs(goodsReceipt.totalAmount - purchaseOrder.total) > 0.01) {
      pricesMatch = false;
      newDiscrepancies.push(
        `Total amount mismatch: GRN (${formatCurrency(goodsReceipt.totalAmount)}) vs PO (${formatCurrency(purchaseOrder.total)})`
      );
    }

    // Compare item quantities
    if (goodsReceipt.items.length !== purchaseOrder.items.length) {
      itemsMatch = false;
      newDiscrepancies.push('Item count mismatch between GRN and PO');
    } else {
      for (let i = 0; i < goodsReceipt.items.length; i++) {
        const grnItem = goodsReceipt.items[i];
        const poItem = purchaseOrder.items[i];
        if (grnItem.orderedQuantity !== poItem.quantity) {
          quantitiesMatch = false;
          newDiscrepancies.push(
            `Quantity mismatch for ${grnItem.productName}: Ordered ${poItem.quantity}, Received ${grnItem.orderedQuantity}`
          );
        }
      }
    }

    // Compare with invoice if provided
    if (invoiceTotal !== undefined) {
      if (Math.abs(goodsReceipt.totalAmount - invoiceTotal) > 0.01) {
        pricesMatch = false;
        newDiscrepancies.push(
          `Total amount mismatch: GRN (${formatCurrency(goodsReceipt.totalAmount)}) vs Invoice (${formatCurrency(invoiceTotal)})`
        );
      }
    }

    const status = newDiscrepancies.length === 0 ? 'matched' : 'mismatched';
    setMatchStatus(status);
    setDiscrepancies(newDiscrepancies);
  };

  const handleMatch = async () => {
    if (!goodsReceipt || !po) return;

    try {
      setLoading(true);
      await performThreeWayMatch(goodsReceipt.id, po.total, invoiceTotal);
      toast.success('Three-way match performed');
      onSuccess?.();
    } catch {
      toast.error('Failed to perform three-way match');
    } finally {
      setLoading(false);
    }
  };

  if (!goodsReceipt || !po) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Three-Way Match</DialogTitle>
          <DialogDescription>
            Match GRN, Purchase Order, and Vendor Invoice
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm font-medium text-blue-900">Goods Receipt Note</p>
              <p className="text-lg font-bold">{goodsReceipt.grnNumber}</p>
              <p className="text-sm mt-2">{formatCurrency(goodsReceipt.totalAmount)}</p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-sm font-medium text-green-900">Purchase Order</p>
              <p className="text-lg font-bold">{po.poNumber}</p>
              <p className="text-sm mt-2">{formatCurrency(po.total)}</p>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <p className="text-sm font-medium text-purple-900">Vendor Invoice</p>
              <div className="space-y-2 mt-2">
                <Input
                  placeholder="Invoice Number"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                />
                <Input
                  type="number"
                  step="0.01"
                  placeholder="Invoice Total"
                  value={invoiceTotal || ''}
                  onChange={(e) => {
                    const value = e.target.value ? parseFloat(e.target.value) : undefined;
                    setInvoiceTotal(value);
                    if (value !== undefined && po) {
                      performMatch(po);
                    }
                  }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Match Status</Label>
            <div className="flex items-center gap-2">
              {matchStatus === 'matched' ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <Badge variant="default" className="bg-green-600">Matched</Badge>
                </>
              ) : matchStatus === 'mismatched' ? (
                <>
                  <XCircle className="h-5 w-5 text-red-600" />
                  <Badge variant="destructive">Mismatched</Badge>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                  <Badge variant="outline">Pending</Badge>
                </>
              )}
            </div>
          </div>

          {discrepancies.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-sm font-medium text-red-900 mb-2">Discrepancies Found:</p>
              <ul className="list-disc list-inside space-y-1 text-sm text-red-700">
                {discrepancies.map((disc, index) => (
                  <li key={index}>{disc}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <Label>Item Comparison</Label>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>PO Qty</TableHead>
                  <TableHead>GRN Qty</TableHead>
                  <TableHead>PO Price</TableHead>
                  <TableHead>GRN Price</TableHead>
                  <TableHead>Match</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {goodsReceipt.items.map((grnItem, index) => {
                  const poItem = po.items[index];
                  const qtyMatch = grnItem.orderedQuantity === poItem?.quantity;
                  const priceMatch = Math.abs(grnItem.unitPrice - (poItem?.unitPrice || 0)) < 0.01;
                  const itemMatch = qtyMatch && priceMatch;

                  return (
                    <TableRow key={index}>
                      <TableCell>{grnItem.productName}</TableCell>
                      <TableCell>{poItem?.quantity || 0}</TableCell>
                      <TableCell>{grnItem.orderedQuantity}</TableCell>
                      <TableCell>{formatCurrency(poItem?.unitPrice || 0)}</TableCell>
                      <TableCell>{formatCurrency(grnItem.unitPrice)}</TableCell>
                      <TableCell>
                        {itemMatch ? (
                          <CheckCircle2 className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleMatch} disabled={loading || matchStatus === 'pending'}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Perform Match
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

