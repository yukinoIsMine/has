'use client';

import { useEffect, useState, useCallback } from 'react';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GoodsReceiptNote, QualityInspectionStatus, DeliveryNoteItem, PurchaseOrder } from '@/types';
import { useGoodsReceipts } from '@/hooks/useGoodsReceipts';
import { usePurchaseOrders } from '@/hooks/usePurchaseOrders';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface GoodsReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goodsReceipt: GoodsReceiptNote | null;
  purchaseOrderId?: string;
  onSuccess?: () => void;
}

export function GoodsReceiptDialog({ open, onOpenChange, goodsReceipt, purchaseOrderId, onSuccess }: GoodsReceiptDialogProps) {
  const { createGoodsReceipt, performQualityInspection, approveGoodsReceipt, loading } = useGoodsReceipts();
  const { getPurchaseOrderById } = usePurchaseOrders();
  const [po, setPO] = useState<PurchaseOrder | null>(null);
  const [deliveryNoteNumber, setDeliveryNoteNumber] = useState('');
  const [grnItems, setGrnItems] = useState<DeliveryNoteItem[]>([]);
  const [qualityStatus, setQualityStatus] = useState<QualityInspectionStatus>('pending');
  const [qualityNotes, setQualityNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadPurchaseOrder = useCallback(async () => {
    const poId = purchaseOrderId || (goodsReceipt?.purchaseOrderId);
    if (!poId) return;
    try {
      const purchaseOrder = await getPurchaseOrderById(poId);
      if (purchaseOrder) {
        setPO(purchaseOrder);
        // Initialize GRN items from PO only if creating new GRN
        if (!goodsReceipt) {
          setGrnItems(
            purchaseOrder.items.map(item => ({
              productId: item.productId,
              productName: item.productName,
              orderedQuantity: item.quantity,
              deliveredQuantity: item.quantity,
              unit: item.unit || 'units',
              unitPrice: item.unitPrice,
              totalPrice: item.totalPrice,
            }))
          );
        }
      } else {
        toast.error('Purchase order not found');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('Error loading purchase order:', err);
      toast.error(`Failed to load purchase order: ${errorMessage}`);
    }
  }, [purchaseOrderId, goodsReceipt, getPurchaseOrderById]);

  useEffect(() => {
    if (purchaseOrderId && !goodsReceipt) {
      loadPurchaseOrder();
    }
    if (goodsReceipt) {
      setDeliveryNoteNumber(goodsReceipt.deliveryNoteNumber || '');
      setGrnItems(goodsReceipt.items);
      setQualityStatus(goodsReceipt.qualityInspectionStatus);
      setQualityNotes(goodsReceipt.qualityInspectionNotes || '');
      // Load PO if we have the purchaseOrderId from GRN
      if (goodsReceipt.purchaseOrderId && !po) {
        loadPurchaseOrder();
      }
    }
  }, [purchaseOrderId, goodsReceipt, loadPurchaseOrder, po]);

  const handleItemQuantityChange = (index: number, quantity: number) => {
    const newItems = [...grnItems];
    newItems[index].deliveredQuantity = quantity;
    newItems[index].totalPrice = newItems[index].unitPrice * quantity;
    setGrnItems(newItems);
  };

  const handleQualityInspection = async () => {
    if (!goodsReceipt) return;
    try {
      await performQualityInspection(goodsReceipt.id, qualityStatus, qualityNotes);
      toast.success('Quality inspection updated');
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to update quality inspection: ${errorMessage}`);
    }
  };

  const handleApprove = async () => {
    if (!goodsReceipt) return;
    try {
      setIsSubmitting(true);
      await approveGoodsReceipt(goodsReceipt.id);
      toast.success('Goods receipt approved and stock updated');
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to approve goods receipt: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreate = async () => {
    const poId = purchaseOrderId || (goodsReceipt?.purchaseOrderId);
    if (!poId || !po) {
      toast.error('Purchase order is required to create goods receipt');
      return;
    }
    try {
      setIsSubmitting(true);
      const { user } = useAuthStore.getState();
      if (!user) {
        toast.error('User not authenticated');
        return;
      }
      await createGoodsReceipt({
        purchaseOrderId: poId,
        purchaseOrderNumber: po.poNumber,
        vendor: po.vendor,
        deliveryNoteNumber,
        items: grnItems,
        totalAmount: grnItems.reduce((sum, item) => sum + item.totalPrice, 0),
        qualityInspectionStatus: 'pending',
        receivingClerk: user.uid,
        receivingDate: new Date(),
      });
      toast.success('Goods receipt created successfully');
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to create goods receipt: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAmount = grnItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const isPerishable = po?.items?.some((item) => 
    ['food', 'beverage'].includes(item.productName?.toLowerCase() || '')
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {goodsReceipt ? `Goods Receipt: ${goodsReceipt.grnNumber}` : 'Create Goods Receipt Note'}
          </DialogTitle>
          <DialogDescription>
            {goodsReceipt ? 'View and manage goods receipt details' : 'Create GRN from purchase order'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {po && (
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm font-medium">Purchase Order: {po.poNumber}</p>
              <p className="text-sm text-gray-600">Vendor: {po.vendor?.name}</p>
            </div>
          )}

          {!goodsReceipt && (
            <div className="space-y-2">
              <Label htmlFor="deliveryNoteNumber">Delivery Note Number</Label>
              <Input
                id="deliveryNoteNumber"
                value={deliveryNoteNumber}
                onChange={(e) => setDeliveryNoteNumber(e.target.value)}
                placeholder="DN-XXXX"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label>Items Received</Label>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Ordered Qty</TableHead>
                  <TableHead>Delivered Qty</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {grnItems.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell>{item.productName}</TableCell>
                    <TableCell>{item.orderedQuantity}</TableCell>
                    <TableCell>
                      {goodsReceipt ? (
                        item.deliveredQuantity
                      ) : (
                        <Input
                          type="number"
                          min="0"
                          value={item.deliveredQuantity}
                          onChange={(e) => handleItemQuantityChange(index, parseInt(e.target.value) || 0)}
                          className="w-20"
                        />
                      )}
                    </TableCell>
                    <TableCell>{formatCurrency(item.unitPrice)}</TableCell>
                    <TableCell className="font-medium">{formatCurrency(item.totalPrice)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {isPerishable && goodsReceipt && (
            <div className="border rounded-lg p-4 space-y-4 bg-yellow-50">
              <h4 className="font-medium">Quality Inspection (Required for Perishables)</h4>
              <div className="space-y-2">
                <Label>Inspection Status</Label>
                <Select
                  value={qualityStatus}
                  onValueChange={(value) => setQualityStatus(value as QualityInspectionStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Inspection Notes</Label>
                <Textarea
                  value={qualityNotes}
                  onChange={(e) => setQualityNotes(e.target.value)}
                  placeholder="Quality inspection notes..."
                  rows={3}
                />
              </div>
              <Button onClick={handleQualityInspection} disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Update Quality Inspection
              </Button>
            </div>
          )}

          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="font-medium">Total Amount:</span>
              <span className="text-lg font-bold">{formatCurrency(totalAmount)}</span>
            </div>
          </div>

          {goodsReceipt && (
            <div className="space-y-2">
              <div className="text-sm">
                <strong>3-Way Match Status:</strong>{' '}
                <Badge variant={goodsReceipt.threeWayMatchStatus === 'matched' ? 'default' : 'destructive'}>
                  {goodsReceipt.threeWayMatchStatus}
                </Badge>
              </div>
              <div className="text-sm">
                <strong>Stock Updated:</strong>{' '}
                {goodsReceipt.stockUpdated ? (
                  <Badge variant="default">Yes</Badge>
                ) : (
                  <Badge variant="outline">No</Badge>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!goodsReceipt && (
            <Button onClick={handleCreate} disabled={isSubmitting || loading}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create GRN
            </Button>
          )}
          {goodsReceipt && goodsReceipt.status === 'pending' && (
            <Button onClick={handleApprove} disabled={isSubmitting || loading}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Approve & Update Stock
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

