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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { QuotationRequest, VendorQuotation, VendorInfo } from '@/types';
import { useQuotations } from '@/hooks/useQuotations';
import { toast } from 'sonner';
import { Loader2, Plus, CheckCircle2, ArrowRight } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface QuotationRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quotationRequest: QuotationRequest | null;
  onSuccess?: () => void;
  onCreatePO?: (quotationRequestId: string) => void;
}

export function QuotationRequestDialog({ open, onOpenChange, quotationRequest, onSuccess, onCreatePO }: QuotationRequestDialogProps) {
  const { addVendorQuotation, getVendorQuotations, selectVendorQuotation, loading } = useQuotations();
  const [vendorQuotes, setVendorQuotes] = useState<VendorQuotation[]>([]);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [showAddQuote, setShowAddQuote] = useState(false);
  const [newVendor, setNewVendor] = useState<VendorInfo>({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
  });
  const [quoteItems, setQuoteItems] = useState<Array<{ productId: string; productName: string; quantity: number; unitPrice: number }>>([]);

  const loadVendorQuotes = useCallback(async () => {
    if (!quotationRequest) return;
    setLoadingQuotes(true);
    try {
      const quotes = await getVendorQuotations(quotationRequest.id);
      setVendorQuotes(quotes);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('Error loading vendor quotes:', err);
      toast.error(`Failed to load vendor quotes: ${errorMessage}`);
    } finally {
      setLoadingQuotes(false);
    }
  }, [quotationRequest?.id, getVendorQuotations]);

  useEffect(() => {
    if (open && quotationRequest) {
      loadVendorQuotes();
      // Initialize quote items from quotation request items
      setQuoteItems(
        quotationRequest.items.map(item => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.lastOrderPrice || 0,
        }))
      );
    } else if (!open) {
      // Reset state when dialog closes
      setVendorQuotes([]);
      setQuoteItems([]);
      setShowAddQuote(false);
      setNewVendor({ name: '', contactPerson: '', phone: '', email: '', address: '' });
    }
  }, [open, quotationRequest?.id, loadVendorQuotes]);

  const handleAddQuote = async () => {
    if (!quotationRequest) return;

    try {
      const subtotal = quoteItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const total = subtotal; // Add tax if needed

      await addVendorQuotation(quotationRequest.id, {
        vendor: newVendor,
        items: quoteItems.map(item => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.unitPrice * item.quantity,
        })),
        subtotal,
        total,
        paymentTerms: 'cash',
        isSelected: false,
      });

      toast.success('Vendor quotation added');
      setShowAddQuote(false);
      setNewVendor({ name: '', contactPerson: '', phone: '', email: '', address: '' });
      await loadVendorQuotes();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to add vendor quotation: ${errorMessage}`);
    }
  };

  const handleSelectQuote = async (quoteId: string) => {
    if (!quotationRequest) return;
    try {
      await selectVendorQuotation(quotationRequest.id, quoteId);
      toast.success('Vendor quotation selected');
      // Reload vendor quotes to get updated selection status
      await loadVendorQuotes();
      onSuccess?.();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to select vendor quotation: ${errorMessage}`);
    }
  };

  if (!quotationRequest) return null;

  const hasMinimumQuotes = vendorQuotes.length >= (quotationRequest.minimumQuotesRequired || 2);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Quotation Request: {quotationRequest.qrNumber}</DialogTitle>
          <DialogDescription>
            Manage vendor quotations. Minimum {quotationRequest.minimumQuotesRequired || 3} quotes required.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">
                Quotes received: {vendorQuotes.length} / {quotationRequest.minimumQuotesRequired || 3}
              </p>
              {!hasMinimumQuotes && (
                <Badge variant="destructive" className="mt-2">
                  Need {(quotationRequest.minimumQuotesRequired || 3) - vendorQuotes.length} more quote(s)
                </Badge>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddQuote(!showAddQuote)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Vendor Quote
            </Button>
          </div>

          {loadingQuotes && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
              <span className="ml-2 text-sm text-gray-600">Loading vendor quotes...</span>
            </div>
          )}

          {showAddQuote && (
            <div className="border rounded-lg p-4 space-y-4 bg-gray-50">
              <h4 className="font-medium">Add New Vendor Quotation</h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Vendor Name *</Label>
                  <Input
                    value={newVendor.name}
                    onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })}
                    placeholder="Vendor name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contact Person</Label>
                  <Input
                    value={newVendor.contactPerson || ''}
                    onChange={(e) => setNewVendor({ ...newVendor, contactPerson: e.target.value })}
                    placeholder="Contact person"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={newVendor.phone || ''}
                    onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })}
                    placeholder="Phone number"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={newVendor.email || ''}
                    onChange={(e) => setNewVendor({ ...newVendor, email: e.target.value })}
                    placeholder="Email"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Address</Label>
                <Textarea
                  value={newVendor.address || ''}
                  onChange={(e) => setNewVendor({ ...newVendor, address: e.target.value })}
                  placeholder="Vendor address"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label>Quote Items</Label>
                <div className="space-y-2">
                  {quoteItems.map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="flex-1">{item.productName} (Qty: {item.quantity})</span>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => {
                          const newItems = [...quoteItems];
                          newItems[index].unitPrice = parseFloat(e.target.value) || 0;
                          setQuoteItems(newItems);
                        }}
                        className="w-32"
                        placeholder="Unit Price"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <Button onClick={handleAddQuote} disabled={!newVendor.name || loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Add Quote
              </Button>
            </div>
          )}

          {!loadingQuotes && vendorQuotes.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-medium">Vendor Quotations</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Payment Terms</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendorQuotes.map((quote) => (
                    <TableRow key={quote.id}>
                      <TableCell>{quote.vendor.name}</TableCell>
                      <TableCell>{quote.items.length} items</TableCell>
                      <TableCell className="font-medium">{formatCurrency(quote.total)}</TableCell>
                      <TableCell>{quote.paymentTerms}</TableCell>
                      <TableCell>
                        {quote.isSelected ? (
                          <Badge variant="default">Selected</Badge>
                        ) : (
                          <Badge variant="outline">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {!quote.isSelected && (
                          <Button
                            size="sm"
                            onClick={() => handleSelectQuote(quote.id)}
                            disabled={loading}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Select
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {!loadingQuotes && vendorQuotes.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <p>No vendor quotations yet. Add your first quote above.</p>
            </div>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          {quotationRequest.selectedQuoteId && hasMinimumQuotes && (
            <Button
              onClick={() => {
                if (onCreatePO && quotationRequest.selectedQuoteId) {
                  onCreatePO(quotationRequest.id);
                }
              }}
              className="flex-1"
            >
              <ArrowRight className="h-4 w-4 mr-2" />
              Create Purchase Order
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

