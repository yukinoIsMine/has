'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus, 
  Edit, 
  Eye,
  AlertCircle,
  FileText,
  ShoppingCart,
  Package,
  CheckCircle2,
  Receipt,
  X,
  ArrowRight
} from 'lucide-react';
import { useStockAlerts } from '@/hooks/useStockAlerts';
import { usePurchaseRequisitions } from '@/hooks/usePurchaseRequisitions';
import { useQuotations } from '@/hooks/useQuotations';
import { usePurchaseOrders } from '@/hooks/usePurchaseOrders';
import { useGoodsReceipts } from '@/hooks/useGoodsReceipts';
import { StockAlert, PurchaseRequisition, QuotationRequest, PurchaseOrder, GoodsReceiptNote } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { StockAlertDialog } from '@/components/procurement/StockAlertDialog';
import { RequisitionFormDialog } from '@/components/procurement/RequisitionFormDialog';
import { QuotationRequestDialog } from '@/components/procurement/QuotationRequestDialog';
import { PurchaseOrderDialog } from '@/components/procurement/PurchaseOrderDialog';
import { GoodsReceiptDialog } from '@/components/procurement/GoodsReceiptDialog';
import { ThreeWayMatchDialog } from '@/components/procurement/ThreeWayMatchDialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export default function ProcurementPage() {
  const { alerts, loading: alertsLoading } = useStockAlerts();
  const { requisitions, loading: requisitionsLoading, approveRequisition, rejectRequisition } = usePurchaseRequisitions();
  const { quotationRequests, loading: quotationsLoading, createQuotationRequest } = useQuotations();
  const { purchaseOrders, loading: ordersLoading } = usePurchaseOrders();
  const { goodsReceipts, loading: receiptsLoading } = useGoodsReceipts();

  const [selectedAlert, setSelectedAlert] = useState<StockAlert | null>(null);
  const [selectedRequisition, setSelectedRequisition] = useState<PurchaseRequisition | null>(null);
  const [selectedQuotation, setSelectedQuotation] = useState<QuotationRequest | null>(null);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [selectedGRN, setSelectedGRN] = useState<GoodsReceiptNote | null>(null);
  
  const [isRequisitionFormOpen, setIsRequisitionFormOpen] = useState(false);
  const [isQuotationDialogOpen, setIsQuotationDialogOpen] = useState(false);
  const [isPODialogOpen, setIsPODialogOpen] = useState(false);
  const [isGRNDialogOpen, setIsGRNDialogOpen] = useState(false);
  const [isThreeWayMatchOpen, setIsThreeWayMatchOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [requisitionToReject, setRequisitionToReject] = useState<PurchaseRequisition | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const activeAlerts = alerts.filter(a => a.status === 'active');
  const pendingRequisitions = requisitions.filter(r => r.status === 'pending');
  const approvedRequisitions = requisitions.filter(r => r.status === 'approved');

  const handleApproveRequisition = async (req: PurchaseRequisition) => {
    try {
      await approveRequisition(req.id);
      toast.success('Purchase requisition approved');
    } catch {
      toast.error('Failed to approve requisition');
    }
  };

  const handleRejectRequisition = async () => {
    if (!requisitionToReject || !rejectReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }
    try {
      await rejectRequisition(requisitionToReject.id, rejectReason);
      toast.success('Purchase requisition rejected');
      setRejectDialogOpen(false);
      setRequisitionToReject(null);
      setRejectReason('');
    } catch {
      toast.error('Failed to reject requisition');
    }
  };

  const handleCreateQuotationRequest = async (req: PurchaseRequisition) => {
    try {
      await createQuotationRequest({
        purchaseRequisitionId: req.id,
        items: req.items,
        minimumQuotesRequired: 3,
      });
      toast.success('Quotation request created successfully');
    } catch (err) {
      console.error('Error creating quotation request:', err);
      toast.error('Failed to create quotation request');
    }
  };

  const handleCreatePOFromQR = (quotationRequestId: string, selectedQuoteId: string) => {
    const qr = quotationRequests.find(q => q.id === quotationRequestId);
    if (qr) {
      setSelectedQuotation(qr);
      setIsQuotationDialogOpen(false);
      // Open PO dialog with the quotation request and selected quote
      setTimeout(() => {
        setIsPODialogOpen(true);
      }, 100);
    }
  };

  const stats = {
    activeAlerts: activeAlerts.length,
    pendingRequisitions: pendingRequisitions.length,
    pendingQuotations: quotationRequests.filter(q => q.status === 'pending').length,
    pendingPOs: purchaseOrders.filter(po => po.status === 'pending' || po.status === 'draft').length,
    pendingGRNs: goodsReceipts.filter(grn => grn.status === 'pending').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Procurement</h1>
            <p className="text-gray-600 mt-1">Manage procurement workflow from requisition to payment</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.activeAlerts}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending PRs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.pendingRequisitions}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending QRs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.pendingQuotations}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending POs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.pendingPOs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending GRNs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats.pendingGRNs}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="alerts" className="space-y-4">
          <TabsList>
            <TabsTrigger value="alerts">
              <AlertCircle className="h-4 w-4 mr-2" />
              Stock Alerts
            </TabsTrigger>
            <TabsTrigger value="requisitions">
              <FileText className="h-4 w-4 mr-2" />
              Requisitions
            </TabsTrigger>
            <TabsTrigger value="quotations">
              <ShoppingCart className="h-4 w-4 mr-2" />
              Quotations
            </TabsTrigger>
            <TabsTrigger value="purchase-orders">
              <Package className="h-4 w-4 mr-2" />
              Purchase Orders
            </TabsTrigger>
            <TabsTrigger value="goods-receipts">
              <Receipt className="h-4 w-4 mr-2" />
              Goods Receipts
            </TabsTrigger>
          </TabsList>

          {/* Stock Alerts Tab */}
          <TabsContent value="alerts" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Stock Alerts</CardTitle>
                  <Button variant="outline" size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Manual Alert
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {alertsLoading ? (
                  <div className="text-center py-8">Loading alerts...</div>
                ) : alerts.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No stock alerts</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Current Stock</TableHead>
                        <TableHead>Threshold</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {alerts.map((alert) => (
                        <TableRow key={alert.id}>
                          <TableCell className="font-medium">{alert.productName}</TableCell>
                          <TableCell>
                            <Badge variant={alert.currentStock === 0 ? 'destructive' : 'outline'}>
                              {alert.currentStock}
                            </Badge>
                          </TableCell>
                          <TableCell>{alert.threshold}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">{alert.alertType}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={alert.status === 'active' ? 'destructive' : 'outline'}>
                              {alert.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedAlert(alert)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Requisitions Tab */}
          <TabsContent value="requisitions" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Purchase Requisitions</CardTitle>
                  <Button onClick={() => setIsRequisitionFormOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create PR
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {requisitionsLoading ? (
                  <div className="text-center py-8">Loading requisitions...</div>
                ) : requisitions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No purchase requisitions</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PR Number</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {requisitions.map((req) => (
                        <TableRow key={req.id}>
                          <TableCell className="font-medium">{req.prNumber}</TableCell>
                          <TableCell>{req.items.length} items</TableCell>
                          <TableCell>{formatCurrency(req.totalEstimatedCost)}</TableCell>
                          <TableCell>
                            <Badge variant={
                              req.status === 'approved' ? 'default' :
                              req.status === 'rejected' ? 'destructive' :
                              'outline'
                            }>
                              {req.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedRequisition(req);
                                  setIsRequisitionFormOpen(true);
                                }}
                                title="View Details"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              {req.status === 'pending' && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleApproveRequisition(req)}
                                    className="text-green-600 hover:text-green-700"
                                    title="Approve"
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setRequisitionToReject(req);
                                      setRejectDialogOpen(true);
                                    }}
                                    className="text-red-600 hover:text-red-700"
                                    title="Reject"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                              {req.status === 'approved' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleCreateQuotationRequest(req)}
                                  className="text-blue-600 hover:text-blue-700"
                                  title="Create Quotation Request"
                                >
                                  <ArrowRight className="h-4 w-4" />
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

          {/* Quotations Tab */}
          <TabsContent value="quotations" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Quotation Requests</CardTitle>
                  {approvedRequisitions.length > 0 && (
                    <Button
                      variant="outline"
                      onClick={async () => {
                        // Create QR from first approved PR that doesn't have a QR yet
                        const prWithoutQR = approvedRequisitions.find(
                          pr => !quotationRequests.some(qr => qr.purchaseRequisitionId === pr.id)
                        );
                        if (prWithoutQR) {
                          await handleCreateQuotationRequest(prWithoutQR);
                        } else {
                          toast.info('All approved requisitions already have quotation requests');
                        }
                      }}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Create QR from Approved PR
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {quotationsLoading ? (
                  <div className="text-center py-8">Loading quotations...</div>
                ) : quotationRequests.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No quotation requests</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>QR Number</TableHead>
                        <TableHead>PR Number</TableHead>
                        <TableHead>Quotes</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {quotationRequests.map((qr) => (
                        <TableRow key={qr.id}>
                          <TableCell className="font-medium">{qr.qrNumber}</TableCell>
                          <TableCell>{qr.purchaseRequisitionId}</TableCell>
                          <TableCell>{qr.vendorQuotes.length} / {qr.minimumQuotesRequired || 3}</TableCell>
                          <TableCell>
                            <Badge variant={qr.status === 'approved' ? 'default' : 'outline'}>
                              {qr.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedQuotation(qr);
                                  setIsQuotationDialogOpen(true);
                                }}
                                title="View Details"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              {qr.status === 'approved' && qr.selectedQuoteId && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedQuotation(qr);
                                    setIsPODialogOpen(true);
                                  }}
                                  className="text-blue-600 hover:text-blue-700"
                                  title="Create Purchase Order"
                                >
                                  <ArrowRight className="h-4 w-4" />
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

          {/* Purchase Orders Tab */}
          <TabsContent value="purchase-orders" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Purchase Orders</CardTitle>
              </CardHeader>
              <CardContent>
                {ordersLoading ? (
                  <div className="text-center py-8">Loading purchase orders...</div>
                ) : purchaseOrders.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No purchase orders</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {purchaseOrders.map((po) => (
                        <TableRow key={po.id}>
                          <TableCell className="font-medium">{po.poNumber}</TableCell>
                          <TableCell>{po.vendor.name}</TableCell>
                          <TableCell>{formatCurrency(po.total)}</TableCell>
                          <TableCell>
                            <Badge variant={po.status === 'approved' ? 'default' : 'outline'}>
                              {po.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedPO(po);
                                  setIsPODialogOpen(true);
                                }}
                                title="View Details"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              {po.status === 'approved' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedPO(po);
                                    setIsGRNDialogOpen(true);
                                  }}
                                  className="text-green-600 hover:text-green-700"
                                  title="Create Goods Receipt Note"
                                >
                                  <Receipt className="h-4 w-4" />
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

          {/* Goods Receipts Tab */}
          <TabsContent value="goods-receipts" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Goods Receipt Notes</CardTitle>
              </CardHeader>
              <CardContent>
                {receiptsLoading ? (
                  <div className="text-center py-8">Loading goods receipts...</div>
                ) : goodsReceipts.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No goods receipts</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>GRN Number</TableHead>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Match Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {goodsReceipts.map((grn) => (
                        <TableRow key={grn.id}>
                          <TableCell className="font-medium">{grn.grnNumber}</TableCell>
                          <TableCell>{grn.purchaseOrderNumber}</TableCell>
                          <TableCell>{formatCurrency(grn.totalAmount)}</TableCell>
                          <TableCell>
                            <Badge variant={grn.threeWayMatchStatus === 'matched' ? 'default' : 'destructive'}>
                              {grn.threeWayMatchStatus}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedGRN(grn);
                                  setIsGRNDialogOpen(true);
                                }}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedGRN(grn);
                                  setIsThreeWayMatchOpen(true);
                                }}
                              >
                                <CheckCircle2 className="h-4 w-4" />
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
        </Tabs>
      </div>

      {/* Dialogs */}
      {selectedAlert && (
        <StockAlertDialog
          open={!!selectedAlert}
          onOpenChange={(open) => !open && setSelectedAlert(null)}
          alert={selectedAlert}
        />
      )}

      <RequisitionFormDialog
        open={isRequisitionFormOpen}
        onOpenChange={setIsRequisitionFormOpen}
        requisition={selectedRequisition}
        onSuccess={() => {
          setSelectedRequisition(null);
          setIsRequisitionFormOpen(false);
        }}
      />

      {selectedQuotation && (
        <QuotationRequestDialog
          open={isQuotationDialogOpen}
          onOpenChange={setIsQuotationDialogOpen}
          quotationRequest={selectedQuotation}
          onSuccess={() => {
            // Reload quotations to get updated data
          }}
          onCreatePO={handleCreatePOFromQR}
        />
      )}

      {(selectedPO || selectedQuotation) && (
        <PurchaseOrderDialog
          open={isPODialogOpen}
          onOpenChange={(open) => {
            setIsPODialogOpen(open);
            if (!open) {
              setSelectedPO(null);
              if (selectedQuotation) {
                setSelectedQuotation(null);
              }
            }
          }}
          purchaseOrder={selectedPO}
          quotationRequestId={selectedQuotation?.id}
          selectedQuotationId={selectedQuotation?.selectedQuoteId}
          onSuccess={() => {
            setSelectedPO(null);
            setSelectedQuotation(null);
            setIsPODialogOpen(false);
          }}
          onCreateGRN={(poId) => {
            setIsPODialogOpen(false);
            // Find the PO and open GRN dialog
            const po = purchaseOrders.find(p => p.id === poId);
            if (po) {
              setSelectedPO(null);
              setIsGRNDialogOpen(true);
            }
          }}
        />
      )}

      {(selectedGRN || selectedPO) && (
        <>
          <GoodsReceiptDialog
            open={isGRNDialogOpen}
            onOpenChange={(open) => {
              setIsGRNDialogOpen(open);
              if (!open) {
                setSelectedGRN(null);
                setSelectedPO(null);
              }
            }}
            goodsReceipt={selectedGRN}
            purchaseOrderId={selectedPO?.id}
            onSuccess={() => {
              setSelectedGRN(null);
              setSelectedPO(null);
              setIsGRNDialogOpen(false);
            }}
          />
          {selectedGRN && (
            <ThreeWayMatchDialog
              open={isThreeWayMatchOpen}
              onOpenChange={setIsThreeWayMatchOpen}
              goodsReceipt={selectedGRN}
              onSuccess={() => {
                setSelectedGRN(null);
                setIsThreeWayMatchOpen(false);
              }}
            />
          )}
        </>
      )}

      {/* Reject Requisition Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Purchase Requisition</AlertDialogTitle>
            <AlertDialogDescription>
              Please provide a reason for rejecting this requisition.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label htmlFor="rejectReason">Rejection Reason *</Label>
            <Textarea
              id="rejectReason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter rejection reason..."
              rows={4}
              className="mt-2"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setRejectDialogOpen(false);
              setRequisitionToReject(null);
              setRejectReason('');
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRejectRequisition}
              className="bg-red-600 hover:bg-red-700"
            >
              Reject Requisition
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}

