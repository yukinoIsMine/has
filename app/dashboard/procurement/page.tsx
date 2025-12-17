'use client';

import { useState, useEffect, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  Plus, 
  Eye,
  AlertCircle,
  FileText,
  ShoppingCart,
  Package,
  CheckCircle2,
  Receipt,
  X,
  ArrowRight,
  Search,
  RefreshCw
} from 'lucide-react';
import { useStockAlerts } from '@/hooks/useStockAlerts';
import { usePurchaseRequisitions } from '@/hooks/usePurchaseRequisitions';
import { useQuotations } from '@/hooks/useQuotations';
import { usePurchaseOrders } from '@/hooks/usePurchaseOrders';
import { useGoodsReceipts } from '@/hooks/useGoodsReceipts';
import { useRequirePermission } from '@/hooks/useRequirePermission';
import { usePermissions } from '@/hooks/usePermissions';
import { StockAlert, PurchaseRequisition, QuotationRequest, PurchaseOrder, GoodsReceiptNote, ProcurementStatus } from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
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

// Empty state component - moved outside to avoid creating during render
const EmptyState = ({ icon: Icon, title, description, action }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string; action?: React.ReactNode }) => (
  <Card>
    <CardContent className="flex flex-col items-center justify-center py-12">
      <Icon className="h-12 w-12 text-gray-400 mb-4" />
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-4 text-center">{description}</p>
      {action}
    </CardContent>
  </Card>
);

// Skeleton loader component - moved outside to avoid creating during render
const TableSkeleton = () => (
  <div className="space-y-3">
    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="flex gap-4">
        <Skeleton className="h-10 flex-1" />
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-24" />
      </div>
    ))}
  </div>
);

export default function ProcurementPage() {
  // Permission check hook - must be called inside component
  useRequirePermission('inventory', 'procurement.access');
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission('inventory', 'procurement.purchaseRequisitions');
  const canApprove = hasPermission('inventory', 'procurement.purchaseRequisitions');
  
  const { alerts, loading: alertsLoading, error: alertsError } = useStockAlerts();
  const { requisitions, loading: requisitionsLoading, error: requisitionsError, approveRequisition, rejectRequisition } = usePurchaseRequisitions();
  const { quotationRequests, loading: quotationsLoading, error: quotationsError, createQuotationRequest } = useQuotations();
  const { purchaseOrders, loading: ordersLoading, error: ordersError } = usePurchaseOrders();
  const { goodsReceipts, loading: receiptsLoading, error: receiptsError } = useGoodsReceipts();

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

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProcurementStatus | 'all'>('all');
  const [activeTab, setActiveTab] = useState('alerts');

  const activeAlerts = alerts.filter(a => a.status === 'active');
  const pendingRequisitions = requisitions.filter(r => r.status === 'pending');
  const approvedRequisitions = requisitions.filter(r => r.status === 'approved');

  // Display errors
  useEffect(() => {
    if (alertsError) {
      toast.error(`Failed to load stock alerts: ${alertsError}`);
    }
    if (requisitionsError) {
      toast.error(`Failed to load requisitions: ${requisitionsError}`);
    }
    if (quotationsError) {
      toast.error(`Failed to load quotations: ${quotationsError}`);
    }
    if (ordersError) {
      toast.error(`Failed to load purchase orders: ${ordersError}`);
    }
    if (receiptsError) {
      toast.error(`Failed to load goods receipts: ${receiptsError}`);
    }
  }, [alertsError, requisitionsError, quotationsError, ordersError, receiptsError]);

  const handleApproveRequisition = async (req: PurchaseRequisition) => {
    if (!canApprove) {
      toast.error('You do not have permission to approve requisitions');
      return;
    }
    try {
      await approveRequisition(req.id);
      toast.success('Purchase requisition approved');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to approve requisition: ${errorMessage}`);
    }
  };

  const handleRejectRequisition = async () => {
    if (!requisitionToReject || !rejectReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }
    if (!canApprove) {
      toast.error('You do not have permission to reject requisitions');
      return;
    }
    try {
      await rejectRequisition(requisitionToReject.id, rejectReason);
      toast.success('Purchase requisition rejected');
      setRejectDialogOpen(false);
      setRequisitionToReject(null);
      setRejectReason('');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to reject requisition: ${errorMessage}`);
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
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Failed to create quotation request: ${errorMessage}`);
    }
  };

  const handleCreatePOFromQR = (quotationRequestId: string) => {
    const qr = quotationRequests.find(q => q.id === quotationRequestId);
    if (qr) {
      setSelectedQuotation(qr);
      setIsQuotationDialogOpen(false);
      setTimeout(() => {
        setIsPODialogOpen(true);
      }, 100);
    }
  };

  // Filter functions
  const filteredAlerts = useMemo(() => {
    let filtered = alerts;
    if (searchQuery) {
      filtered = filtered.filter(a => 
        a.productName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(a => a.status === statusFilter as StockAlert['status']);
    }
    return filtered;
  }, [alerts, searchQuery, statusFilter]);

  const filteredRequisitions = useMemo(() => {
    let filtered = requisitions;
    if (searchQuery) {
      filtered = filtered.filter(r => 
        r.prNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.items.some(item => item.productName.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === statusFilter);
    }
    return filtered;
  }, [requisitions, searchQuery, statusFilter]);

  const filteredQuotations = useMemo(() => {
    let filtered = quotationRequests;
    if (searchQuery) {
      filtered = filtered.filter(qr => 
        qr.qrNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        qr.purchaseRequisitionId.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(qr => qr.status === statusFilter);
    }
    return filtered;
  }, [quotationRequests, searchQuery, statusFilter]);

  const filteredPOs = useMemo(() => {
    let filtered = purchaseOrders;
    if (searchQuery) {
      filtered = filtered.filter(po => 
        po.poNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        po.vendor.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(po => po.status === statusFilter);
    }
    return filtered;
  }, [purchaseOrders, searchQuery, statusFilter]);

  const filteredGRNs = useMemo(() => {
    let filtered = goodsReceipts;
    if (searchQuery) {
      filtered = filtered.filter(grn => 
        grn.grnNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        grn.purchaseOrderNumber.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(grn => grn.status === statusFilter);
    }
    return filtered;
  }, [goodsReceipts, searchQuery, statusFilter]);

  const stats = {
    activeAlerts: activeAlerts.length,
    pendingRequisitions: pendingRequisitions.length,
    pendingQuotations: quotationRequests.filter(q => q.status === 'pending').length,
    pendingPOs: purchaseOrders.filter(po => po.status === 'pending' || po.status === 'draft').length,
    pendingGRNs: goodsReceipts.filter(grn => grn.status === 'pending').length,
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'approved':
        return 'default';
      case 'rejected':
      case 'mismatched':
        return 'destructive';
      case 'pending':
        return 'outline';
      case 'draft':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getStatusTooltip = (item: PurchaseRequisition | QuotationRequest | PurchaseOrder | GoodsReceiptNote, type: string) => {
    if (type === 'requisition') {
      return `Status: ${item.status}${item.approvedBy ? ` | Approved by: ${item.approvedByName || 'N/A'}` : ''}${item.rejectedBy ? ` | Rejected by: ${item.rejectedByName || 'N/A'}` : ''}`;
    }
    if (type === 'po') {
      return `Status: ${item.status}${item.approvedBy ? ` | Approved by: ${item.approvedByName || 'N/A'}` : ''}${item.signedBy ? ` | Signed by: ${item.signedByName || 'N/A'}` : ''}`;
    }
    return `Status: ${item.status}`;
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
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('alerts')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.activeAlerts}</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('requisitions')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending PRs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.pendingRequisitions}</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('quotations')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending QRs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.pendingQuotations}</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('purchase-orders')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending POs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.pendingPOs}</div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab('goods-receipts')}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending GRNs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats.pendingGRNs}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex items-center justify-between">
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
          </div>

          {/* Search and Filter */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                    </button>
                  )}
                </div>
                <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as ProcurementStatus | 'all')}>
                  <SelectTrigger className="w-full md:w-48">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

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
                  <TableSkeleton />
                ) : alertsError ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                    <p className="text-red-600 mb-4">{alertsError}</p>
                    <Button variant="outline" onClick={() => window.location.reload()}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Retry
                    </Button>
                  </div>
                ) : filteredAlerts.length === 0 ? (
                  <EmptyState
                    icon={AlertCircle}
                    title={alerts.length === 0 ? "No Stock Alerts" : "No Alerts Found"}
                    description={alerts.length === 0 ? "Stock alerts will appear here when products are running low" : "Try adjusting your search or filters"}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Current Stock</TableHead>
                        <TableHead>Threshold</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAlerts.map((alert) => (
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
                          <TableCell className="text-sm text-gray-600">
                            {formatDate(alert.createdAt)}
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
                  {canCreate && (
                    <Button onClick={() => setIsRequisitionFormOpen(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create PR
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {requisitionsLoading ? (
                  <TableSkeleton />
                ) : requisitionsError ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                    <p className="text-red-600 mb-4">{requisitionsError}</p>
                    <Button variant="outline" onClick={() => window.location.reload()}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Retry
                    </Button>
                  </div>
                ) : filteredRequisitions.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title={requisitions.length === 0 ? "No Purchase Requisitions" : "No Requisitions Found"}
                    description={requisitions.length === 0 ? "Get started by creating your first purchase requisition" : "Try adjusting your search or filters"}
                    action={canCreate && requisitions.length === 0 && (
                      <Button onClick={() => setIsRequisitionFormOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Your First PR
                      </Button>
                    )}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PR Number</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Created By</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRequisitions.map((req) => (
                        <TableRow key={req.id}>
                          <TableCell className="font-medium">{req.prNumber}</TableCell>
                          <TableCell>{req.items.length} items</TableCell>
                          <TableCell>{formatCurrency(req.totalEstimatedCost)}</TableCell>
                          <TableCell>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant={getStatusBadgeVariant(req.status)}>
                                    {req.status}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>{getStatusTooltip(req, 'requisition')}</p>
                                  {req.approvedAt && <p>Approved: {formatDateTime(req.approvedAt)}</p>}
                                  {req.rejectedAt && <p>Rejected: {formatDateTime(req.rejectedAt)}</p>}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {formatDate(req.createdAt)}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {req.createdByName || 'N/A'}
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
                              {req.status === 'pending' && canApprove && (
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
                  <TableSkeleton />
                ) : quotationsError ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                    <p className="text-red-600 mb-4">{quotationsError}</p>
                    <Button variant="outline" onClick={() => window.location.reload()}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Retry
                    </Button>
                  </div>
                ) : filteredQuotations.length === 0 ? (
                  <EmptyState
                    icon={ShoppingCart}
                    title={quotationRequests.length === 0 ? "No Quotation Requests" : "No Quotations Found"}
                    description={quotationRequests.length === 0 ? "Create quotation requests from approved purchase requisitions" : "Try adjusting your search or filters"}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>QR Number</TableHead>
                        <TableHead>PR Number</TableHead>
                        <TableHead>Quotes</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredQuotations.map((qr) => (
                        <TableRow key={qr.id}>
                          <TableCell className="font-medium">{qr.qrNumber}</TableCell>
                          <TableCell>{qr.purchaseRequisitionId}</TableCell>
                          <TableCell>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant={qr.vendorQuotes.length >= (qr.minimumQuotesRequired || 3) ? 'default' : 'destructive'}>
                                    {qr.vendorQuotes.length} / {qr.minimumQuotesRequired || 3}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Minimum {qr.minimumQuotesRequired || 3} quotes required</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(qr.status)}>
                              {qr.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {formatDate(qr.createdAt)}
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
                  <TableSkeleton />
                ) : ordersError ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                    <p className="text-red-600 mb-4">{ordersError}</p>
                    <Button variant="outline" onClick={() => window.location.reload()}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Retry
                    </Button>
                  </div>
                ) : filteredPOs.length === 0 ? (
                  <EmptyState
                    icon={Package}
                    title={purchaseOrders.length === 0 ? "No Purchase Orders" : "No Purchase Orders Found"}
                    description={purchaseOrders.length === 0 ? "Purchase orders will appear here once created from quotation requests" : "Try adjusting your search or filters"}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Approved By</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPOs.map((po) => (
                        <TableRow key={po.id}>
                          <TableCell className="font-medium">{po.poNumber}</TableCell>
                          <TableCell>{po.vendor.name}</TableCell>
                          <TableCell>{formatCurrency(po.total)}</TableCell>
                          <TableCell>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant={getStatusBadgeVariant(po.status)}>
                                    {po.status}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>{getStatusTooltip(po, 'po')}</p>
                                  {po.approvedAt && <p>Approved: {formatDateTime(po.approvedAt)}</p>}
                                  {po.signedAt && <p>Signed: {formatDateTime(po.signedAt)}</p>}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {formatDate(po.createdAt)}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {po.approvedByName || (po.signedBy ? 'Signed' : 'N/A')}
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
                  <TableSkeleton />
                ) : receiptsError ? (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
                    <p className="text-red-600 mb-4">{receiptsError}</p>
                    <Button variant="outline" onClick={() => window.location.reload()}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Retry
                    </Button>
                  </div>
                ) : filteredGRNs.length === 0 ? (
                  <EmptyState
                    icon={Receipt}
                    title={goodsReceipts.length === 0 ? "No Goods Receipts" : "No Goods Receipts Found"}
                    description={goodsReceipts.length === 0 ? "Goods receipt notes will appear here once created from approved purchase orders" : "Try adjusting your search or filters"}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>GRN Number</TableHead>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Match Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredGRNs.map((grn) => (
                        <TableRow key={grn.id}>
                          <TableCell className="font-medium">{grn.grnNumber}</TableCell>
                          <TableCell>{grn.purchaseOrderNumber}</TableCell>
                          <TableCell>{formatCurrency(grn.totalAmount)}</TableCell>
                          <TableCell>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant={getStatusBadgeVariant(grn.threeWayMatchStatus)}>
                                    {grn.threeWayMatchStatus}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Match Status: {grn.threeWayMatchStatus}</p>
                                  {grn.threeWayMatchNotes && <p>Notes: {grn.threeWayMatchNotes}</p>}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {formatDate(grn.createdAt)}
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
          onOpenChange={(open) => {
            setIsQuotationDialogOpen(open);
            if (!open) {
              setSelectedQuotation(null);
            }
          }}
          quotationRequest={selectedQuotation}
          onSuccess={() => {
            // Data will refresh automatically via real-time listeners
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
            const po = purchaseOrders.find(p => p.id === poId);
            if (po) {
              setSelectedPO(po);
              setSelectedQuotation(null);
              setTimeout(() => {
                setIsGRNDialogOpen(true);
              }, 100);
            } else {
              toast.error('Purchase order not found');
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
