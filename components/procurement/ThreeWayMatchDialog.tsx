'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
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
  const [invoiceInputValue, setInvoiceInputValue] = useState<string>(''); // Raw input string
  const [matchStatus, setMatchStatus] = useState<'pending' | 'matched' | 'mismatched'>('pending');
  const [discrepancies, setDiscrepancies] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const invoiceTotalRef = useRef<number | undefined>(invoiceTotal);

  const performMatch = useCallback((purchaseOrder: PurchaseOrder) => {
    if (!goodsReceipt) return;

    // Always use the latest invoiceTotal from ref to avoid stale closures
    const currentInvoiceTotal = invoiceTotalRef.current;
    
    console.log('performMatch called with:', {
      currentInvoiceTotal,
      invoiceTotalFromState: invoiceTotal,
      invoiceTotalRefCurrent: invoiceTotalRef.current,
      grnTotal: goodsReceipt.totalAmount,
      poTotal: purchaseOrder.total
    });
    
    // Update ref if it's out of sync (safety check)
    if (invoiceTotalRef.current !== invoiceTotal) {
      invoiceTotalRef.current = invoiceTotal;
    }
    
    const newDiscrepancies: string[] = [];
    let itemsMatch = true;
    let quantitiesMatch = true;
    let pricesMatch = true;

    // Compare GRN with PO
    const grnPoDiff = Math.abs(goodsReceipt.totalAmount - purchaseOrder.total);
    if (grnPoDiff > 0.01) {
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

    // Compare with invoice if provided - use currentInvoiceTotal from function parameter
    if (currentInvoiceTotal !== undefined && !isNaN(currentInvoiceTotal) && isFinite(currentInvoiceTotal)) {
      // Ensure we're comparing the actual numeric values, not formatted strings
      // Force conversion to numbers to avoid any string comparison issues
      const grnAmount = typeof goodsReceipt.totalAmount === 'number' 
        ? goodsReceipt.totalAmount 
        : Number(goodsReceipt.totalAmount) || 0;
      const poAmount = typeof purchaseOrder.total === 'number'
        ? purchaseOrder.total
        : Number(purchaseOrder.total) || 0;
      const invoiceAmount = typeof currentInvoiceTotal === 'number'
        ? currentInvoiceTotal
        : Number(currentInvoiceTotal) || 0;
      
      // Debug logging to help identify the issue
      console.log('Three-way match comparison:', {
        grnAmount,
        poAmount,
        invoiceAmount,
        currentInvoiceTotal,
        invoiceTotalFromState: invoiceTotal,
        invoiceTotalType: typeof currentInvoiceTotal,
        grnAmountType: typeof goodsReceipt.totalAmount,
        poAmountType: typeof purchaseOrder.total,
        grnInvoiceDiff: Math.abs(grnAmount - invoiceAmount),
        poInvoiceDiff: Math.abs(poAmount - invoiceAmount),
        formattedGRN: formatCurrency(grnAmount),
        formattedPO: formatCurrency(poAmount),
        formattedInvoice: formatCurrency(invoiceAmount),
        willAddDiscrepancy: Math.abs(grnAmount - invoiceAmount) > 0.01 || Math.abs(poAmount - invoiceAmount) > 0.01
      });
      
      const grnInvoiceDiff = Math.abs(grnAmount - invoiceAmount);
      if (grnInvoiceDiff > 0.01) {
        pricesMatch = false;
        newDiscrepancies.push(
          `Total amount mismatch: GRN (${formatCurrency(grnAmount)}) vs Invoice (${formatCurrency(invoiceAmount)})`
        );
      }
      
      // Also compare PO with Invoice
      const poInvoiceDiff = Math.abs(poAmount - invoiceAmount);
      if (poInvoiceDiff > 0.01) {
        pricesMatch = false;
        newDiscrepancies.push(
          `Total amount mismatch: PO (${formatCurrency(poAmount)}) vs Invoice (${formatCurrency(invoiceAmount)})`
        );
      }
    }

    const status = newDiscrepancies.length === 0 ? 'matched' : 'mismatched';
    
    console.log('Setting match status:', {
      status,
      discrepancies: newDiscrepancies,
      currentInvoiceTotal
    });
    
    setMatchStatus(status);
    setDiscrepancies(newDiscrepancies);
  }, [goodsReceipt]);

  const loadPurchaseOrder = async () => {
    if (!goodsReceipt) return;
    try {
      const purchaseOrder = await getPurchaseOrderById(goodsReceipt.purchaseOrderId);
      if (purchaseOrder) {
        setPO(purchaseOrder);
        // Don't call performMatch here - let useEffect handle it
      }
    } catch (err) {
      console.error('Error loading purchase order:', err);
    }
  };

  useEffect(() => {
    if (goodsReceipt) {
      loadPurchaseOrder();
      setInvoiceTotal(undefined);
      setInvoiceNumber('');
      setInvoiceInputValue('');
      setMatchStatus('pending');
      setDiscrepancies([]);
    }
  }, [goodsReceipt]);

  // Update ref when invoiceTotal changes
  useEffect(() => {
    invoiceTotalRef.current = invoiceTotal;
  }, [invoiceTotal]);

  // Re-run match when invoiceTotal or po changes
  useEffect(() => {
    if (po && goodsReceipt) {
      // Use a small delay to ensure state is fully updated
      const timer = setTimeout(() => {
        performMatch(po);
      }, 10);
      return () => clearTimeout(timer);
    }
  }, [invoiceTotal, po, goodsReceipt, performMatch]);

  const handleMatch = async () => {
    if (!goodsReceipt || !po) return;

    // Validate invoice total if provided
    if (invoiceTotal !== undefined) {
      if (isNaN(invoiceTotal) || invoiceTotal < 0) {
        toast.error('Please enter a valid invoice amount');
        return;
      }
    }

    try {
      setLoading(true);
      await performThreeWayMatch(goodsReceipt.id, po.total, invoiceTotal);
      toast.success('Three-way match performed successfully');
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to perform three-way match: ${errorMessage}`);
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
                  type="text"
                  inputMode="numeric"
                  placeholder="Invoice Total (e.g., 50000 or 50,000)"
                  value={invoiceInputValue}
                  onChange={(e) => {
                    const rawInput = e.target.value;
                    
                    // Only allow digits, commas, and single decimal point
                    const sanitized = rawInput.replace(/[^\d,.]/g, '');
                    
                    // Store the sanitized input
                    setInvoiceInputValue(sanitized);
                    
                    // Remove all commas and spaces, then parse
                    const cleanedValue = sanitized.replace(/,/g, '').replace(/\s/g, '').trim();
                    
                    if (cleanedValue === '' || cleanedValue === '.') {
                      setInvoiceTotal(undefined);
                      if (po) {
                        performMatch(po);
                      }
                      return;
                    }
                    
                    // Parse the cleaned value - use Number instead of parseFloat for more reliable parsing
                    const value = Number(cleanedValue);
                    
                    console.log('Invoice input parsing:', {
                      rawInput,
                      sanitized,
                      cleanedValue,
                      parsedValue: value,
                      isValid: !isNaN(value) && isFinite(value) && value >= 0
                    });
                    
                    if (!isNaN(value) && isFinite(value) && value >= 0) {
                      // Only update the numeric value if valid
                      console.log('Setting invoiceTotal to:', value);
                      setInvoiceTotal(value);
                      // performMatch will be called via useEffect when invoiceTotal changes
                    } else {
                      // Invalid input - clear the numeric value
                      setInvoiceTotal(undefined);
                    }
                  }}
                  onBlur={(e) => {
                    const cleanedValue = e.target.value.replace(/,/g, '').replace(/\s/g, '').trim();
                    if (cleanedValue === '' || cleanedValue === '.') {
                      setInvoiceTotal(undefined);
                      setInvoiceInputValue('');
                      return;
                    }
                    const value = Number(cleanedValue);
                    if (isNaN(value) || !isFinite(value) || value < 0) {
                      toast.error('Please enter a valid number');
                      setInvoiceTotal(undefined);
                      setInvoiceInputValue('');
                    } else {
                      // Ensure the numeric value is set correctly first
                      setInvoiceTotal(value);
                      console.log('On blur - setting invoiceTotal to:', value);
                      // Format the input value on blur for better UX
                      setInvoiceInputValue(value.toLocaleString('en-US'));
                      // performMatch will be called via useEffect when invoiceTotal changes
                    }
                  }}
                />
                {invoiceTotal !== undefined && (
                  <div className="text-xs text-gray-600 mt-1 space-y-1">
                    <p className="font-semibold">
                      Entered: {formatCurrency(invoiceTotal)} 
                    </p>
                    <div className="font-mono text-xs bg-gray-100 p-1 rounded space-y-1">
                      <p>Stored numeric: {invoiceTotal}</p>
                      <p>Type: {typeof invoiceTotal}</p>
                      <p>Input string: "{invoiceInputValue}"</p>
                      <p>Parsed from input: {Number(invoiceInputValue.replace(/,/g, ''))}</p>
                    </div>
                  </div>
                )}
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
            {invoiceTotal !== undefined && (
              <div className="text-xs text-gray-500 mt-1 space-y-1 bg-blue-50 p-2 rounded">
                <p className="font-semibold">
                  Comparing: GRN ({formatCurrency(goodsReceipt.totalAmount)}) = PO ({formatCurrency(po.total)}) = Invoice ({formatCurrency(invoiceTotal)})
                </p>
                <div className="font-mono text-xs space-y-1 mt-1">
                  <p>Raw GRN: {goodsReceipt.totalAmount} (type: {typeof goodsReceipt.totalAmount})</p>
                  <p>Raw PO: {po.total} (type: {typeof po.total})</p>
                  <p>Raw Invoice: {invoiceTotal} (type: {typeof invoiceTotal})</p>
                  <p className="font-bold text-red-600">
                    Difference GRN-Invoice: {Math.abs(Number(goodsReceipt.totalAmount) - Number(invoiceTotal))}
                  </p>
                  <p className="font-bold text-red-600">
                    Difference PO-Invoice: {Math.abs(Number(po.total) - Number(invoiceTotal))}
                  </p>
                </div>
              </div>
            )}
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

