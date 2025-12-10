'use client';

import { PurchaseRequisition, QuotationRequest, PurchaseOrder, GoodsReceiptNote } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, CheckCircle2, Circle, XCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface ProcurementWorkflowViewProps {
  requisition?: PurchaseRequisition | null;
  quotationRequest?: QuotationRequest | null;
  purchaseOrder?: PurchaseOrder | null;
  goodsReceipt?: GoodsReceiptNote | null;
}

export function ProcurementWorkflowView({
  requisition,
  quotationRequest,
  purchaseOrder,
  goodsReceipt,
}: ProcurementWorkflowViewProps) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case 'rejected':
      case 'cancelled':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return <Circle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variant = status === 'approved' || status === 'completed' 
      ? 'default' 
      : status === 'rejected' || status === 'cancelled'
      ? 'destructive'
      : 'outline';
    return <Badge variant={variant}>{status}</Badge>;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Procurement Workflow</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4 overflow-x-auto pb-4">
            {/* Purchase Requisition */}
            <div className="flex-1 min-w-[200px]">
              <Card className="border-2">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Purchase Requisition</CardTitle>
                    {requisition && getStatusIcon(requisition.status)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {requisition ? (
                    <>
                      <p className="text-xs font-medium">{requisition.prNumber}</p>
                      <p className="text-xs text-gray-600">{requisition.items.length} items</p>
                      <p className="text-xs font-bold">{formatCurrency(requisition.totalEstimatedCost)}</p>
                      {getStatusBadge(requisition.status)}
                    </>
                  ) : (
                    <p className="text-xs text-gray-400">Not created</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <ArrowRight className="h-6 w-6 text-gray-400 flex-shrink-0" />

            {/* Quotation Request */}
            <div className="flex-1 min-w-[200px]">
              <Card className="border-2">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Quotation Request</CardTitle>
                    {quotationRequest && getStatusIcon(quotationRequest.status)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {quotationRequest ? (
                    <>
                      <p className="text-xs font-medium">{quotationRequest.qrNumber}</p>
                      <p className="text-xs text-gray-600">
                        {quotationRequest.vendorQuotes.length} / {quotationRequest.minimumQuotesRequired || 3} quotes
                      </p>
                      {quotationRequest.selectedQuoteId && (
                        <p className="text-xs text-green-600">Quote selected</p>
                      )}
                      {getStatusBadge(quotationRequest.status)}
                    </>
                  ) : (
                    <p className="text-xs text-gray-400">Not created</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <ArrowRight className="h-6 w-6 text-gray-400 flex-shrink-0" />

            {/* Purchase Order */}
            <div className="flex-1 min-w-[200px]">
              <Card className="border-2">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Purchase Order</CardTitle>
                    {purchaseOrder && getStatusIcon(purchaseOrder.status)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {purchaseOrder ? (
                    <>
                      <p className="text-xs font-medium">{purchaseOrder.poNumber}</p>
                      <p className="text-xs text-gray-600">{purchaseOrder.vendor.name}</p>
                      <p className="text-xs font-bold">{formatCurrency(purchaseOrder.total)}</p>
                      {getStatusBadge(purchaseOrder.status)}
                    </>
                  ) : (
                    <p className="text-xs text-gray-400">Not created</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <ArrowRight className="h-6 w-6 text-gray-400 flex-shrink-0" />

            {/* Goods Receipt Note */}
            <div className="flex-1 min-w-[200px]">
              <Card className="border-2">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Goods Receipt</CardTitle>
                    {goodsReceipt && getStatusIcon(goodsReceipt.status)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {goodsReceipt ? (
                    <>
                      <p className="text-xs font-medium">{goodsReceipt.grnNumber}</p>
                      <p className="text-xs text-gray-600">{goodsReceipt.items.length} items</p>
                      <p className="text-xs font-bold">{formatCurrency(goodsReceipt.totalAmount)}</p>
                      <div className="flex items-center gap-1">
                        {getStatusBadge(goodsReceipt.status)}
                        {goodsReceipt.stockUpdated && (
                          <Badge variant="outline" className="text-xs">Stock Updated</Badge>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-gray-400">Not created</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

