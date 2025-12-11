'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Headphones, Search, Edit, Trash2, Eye, Filter } from 'lucide-react';
import { useConciergeRequests } from '@/hooks/useConciergeRequests';
import { ConciergeRequest, ConciergeRequestStatus, ConciergeRequestCategory } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { ConciergeRequestFormDialog } from '@/components/concierge/ConciergeRequestFormDialog';
import { formatCurrency } from '@/lib/utils';

const statusColors: Record<ConciergeRequestStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  in_progress: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
};

const priorityColors: Record<string, string> = {
  low: 'bg-gray-100 text-gray-800',
  medium: 'bg-yellow-100 text-yellow-800',
  high: 'bg-orange-100 text-orange-800',
  urgent: 'bg-red-100 text-red-800',
};

const paymentMethodLabels: Record<string, string> = {
  cash: 'Cash',
  card: 'Card',
  charge_to_room: 'Charge to Room',
};

export default function ConciergePage() {
  const { requests, loading, updateRequestStatus, updateRequest, deleteRequest } = useConciergeRequests();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ConciergeRequest | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [requestToDelete, setRequestToDelete] = useState<ConciergeRequest | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [requestToView, setRequestToView] = useState<ConciergeRequest | null>(null);

  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      const matchesSearch = 
        r.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.request.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.roomNumber && r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchesCategory = categoryFilter === 'all' || r.category === categoryFilter;
      const matchesPriority = priorityFilter === 'all' || r.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesCategory && matchesPriority;
    });
  }, [requests, searchQuery, statusFilter, categoryFilter, priorityFilter]);

  const stats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const completedRequests = requests.filter(r => r.status === 'completed');
    
    // Calculate revenue following the established pattern:
    // - If paymentMethod === 'charge_to_room' and bookingId exists: DON'T count (already in booking.totalAmount)
    // - If paymentMethod === 'cash' or 'card': Count if paid === true
    // - If no bookingId: Count if paid === true
    const totalRevenue = completedRequests.reduce((sum, r) => {
      const total = r.total || r.actualCost || 0;
      
      // Skip if charged to room with bookingId (already counted in room revenue)
      if (r.paymentMethod === 'charge_to_room' && r.bookingId) {
        return sum;
      }
      
      // Count if paid (cash/card) or no bookingId
      if (r.paid || !r.bookingId) {
        return sum + total;
      }
      
      return sum;
    }, 0);

    const todayRevenue = completedRequests
      .filter(r => {
        const completedDate = r.completedAt ? new Date(r.completedAt) : null;
        if (!completedDate) return false;
        completedDate.setHours(0, 0, 0, 0);
        return completedDate.getTime() === today.getTime();
      })
      .reduce((sum, r) => {
        const total = r.total || r.actualCost || 0;
        if (r.paymentMethod === 'charge_to_room' && r.bookingId) {
          return sum;
        }
        if (r.paid || !r.bookingId) {
          return sum + total;
        }
        return sum;
      }, 0);

    const unpaidRequests = completedRequests.filter(r => {
      const total = r.total || r.actualCost || 0;
      if (total === 0) return false;
      if (r.paymentMethod === 'charge_to_room') return false; // Will be paid at checkout
      return !r.paid;
    }).length;

    return {
      total: requests.length,
      pending: requests.filter(r => r.status === 'pending').length,
      inProgress: requests.filter(r => r.status === 'in_progress').length,
      completed: requests.filter(r => r.status === 'completed').length,
      totalRevenue,
      todayRevenue,
      unpaidRequests,
    };
  }, [requests]);

  const handleCreate = () => {
    setSelectedRequest(null);
    setIsFormDialogOpen(true);
  };

  const handleEdit = (request: ConciergeRequest) => {
    setSelectedRequest(request);
    setIsFormDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!requestToDelete) return;
    try {
      await deleteRequest(requestToDelete.id);
      toast.success('Request deleted successfully');
      setDeleteDialogOpen(false);
      setRequestToDelete(null);
    } catch (err) {
      toast.error('Failed to delete request');
    }
  };

  const handleView = (request: ConciergeRequest) => {
    setRequestToView(request);
    setViewDialogOpen(true);
  };

  const handleStatusChange = async (id: string, newStatus: ConciergeRequestStatus) => {
    try {
      if (newStatus === 'completed') {
        // When completing, we need to ensure payment info is set
        const request = requests.find(r => r.id === id);
        if (request && (!request.actualCost || request.actualCost === 0)) {
          toast.error('Please set actual cost before completing the request');
          return;
        }
        await updateRequest(id, { 
          status: newStatus,
          completedAt: new Date(),
        });
      } else {
        await updateRequestStatus(id, newStatus);
      }
      toast.success('Request status updated');
    } catch (err) {
      toast.error('Failed to update request status');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Concierge Services</h1>
          <p className="text-gray-600 mt-1">Manage guest requests and special arrangements</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Requests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">In Progress</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.totalRevenue)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Today&apos;s Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{formatCurrency(stats.todayRevenue)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Unpaid Requests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.unpaidRequests}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Concierge Requests</CardTitle>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search requests..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                <Button onClick={handleCreate}>
                  <Plus className="h-4 w-4 mr-2" />
                  New Request
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 mb-4">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Filter by category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="transportation">Transportation</SelectItem>
                  <SelectItem value="tickets">Tickets</SelectItem>
                  <SelectItem value="restaurant">Restaurant</SelectItem>
                  <SelectItem value="entertainment">Entertainment</SelectItem>
                  <SelectItem value="shopping">Shopping</SelectItem>
                  <SelectItem value="tour">Tour</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>

              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Filter by priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : filteredRequests.length === 0 ? (
              <div className="text-center py-12">
                <Headphones className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No requests found</p>
                <p className="text-sm text-gray-500 mt-2">Try adjusting your filters or create a new request</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Guest</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Request</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell className="font-medium">{request.guestName}</TableCell>
                      <TableCell>{request.roomNumber || '-'}</TableCell>
                      <TableCell className="capitalize">{request.category}</TableCell>
                      <TableCell className="max-w-md truncate" title={request.request}>
                        {request.request}
                      </TableCell>
                      <TableCell>
                        <Badge className={priorityColors[request.priority]} variant="outline">
                          {request.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusColors[request.status]} variant="outline">
                          {request.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {request.total || request.actualCost ? (
                          formatCurrency(request.total || request.actualCost || 0)
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        {request.paymentMethod ? (
                          <div className="space-y-1">
                            <Badge variant="outline">
                              {paymentMethodLabels[request.paymentMethod] || request.paymentMethod}
                            </Badge>
                            {request.paymentMethod !== 'charge_to_room' && (
                              <div className="text-xs">
                                {request.paid ? (
                                  <span className="text-green-600">Paid</span>
                                ) : (
                                  <span className="text-yellow-600">Unpaid</span>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        {request.createdAt
                          ? new Date(request.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleView(request)}
                            title="View details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {(request.status === 'pending' || request.status === 'in_progress') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(request)}
                              title="Edit"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          )}
                          {request.status === 'pending' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusChange(request.id, 'in_progress')}
                            >
                              Start
                            </Button>
                          )}
                          {request.status === 'in_progress' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusChange(request.id, 'completed')}
                            >
                              Complete
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRequestToDelete(request);
                              setDeleteDialogOpen(true);
                            }}
                            title="Delete"
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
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
      </div>

      {/* Form Dialog */}
      <ConciergeRequestFormDialog
        open={isFormDialogOpen}
        onOpenChange={setIsFormDialogOpen}
        request={selectedRequest}
        onSuccess={() => {
          setSelectedRequest(null);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Request</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this concierge request? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRequestToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View Details Dialog */}
      <AlertDialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Request Details</AlertDialogTitle>
            {requestToView && (
              <AlertDialogDescription asChild>
                <div className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="font-semibold">Guest Name</p>
                      <p>{requestToView.guestName}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Phone</p>
                      <p>{requestToView.guestPhone || '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Room</p>
                      <p>{requestToView.roomNumber || '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Category</p>
                      <p className="capitalize">{requestToView.category}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Priority</p>
                      <Badge className={priorityColors[requestToView.priority]} variant="outline">
                        {requestToView.priority}
                      </Badge>
                    </div>
                    <div>
                      <p className="font-semibold">Status</p>
                      <Badge className={statusColors[requestToView.status]} variant="outline">
                        {requestToView.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div>
                      <p className="font-semibold">Estimated Cost</p>
                      <p>{requestToView.estimatedCost ? formatCurrency(requestToView.estimatedCost) : '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Actual Cost</p>
                      <p>{requestToView.actualCost ? formatCurrency(requestToView.actualCost) : '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Total</p>
                      <p>{requestToView.total ? formatCurrency(requestToView.total) : '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Payment Method</p>
                      <p>{requestToView.paymentMethod ? paymentMethodLabels[requestToView.paymentMethod] : '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Paid</p>
                      <p>{requestToView.paid ? 'Yes' : 'No'}</p>
                    </div>
                    <div>
                      <p className="font-semibold">Created</p>
                      <p>
                        {requestToView.createdAt
                          ? new Date(requestToView.createdAt).toLocaleString('en-US')
                          : '-'}
                      </p>
                    </div>
                    {requestToView.completedAt && (
                      <div>
                        <p className="font-semibold">Completed</p>
                        <p>{new Date(requestToView.completedAt).toLocaleString('en-US')}</p>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold">Request Description</p>
                    <p className="mt-1">{requestToView.request}</p>
                  </div>
                  {requestToView.notes && (
                    <div>
                      <p className="font-semibold">Notes</p>
                      <p className="mt-1">{requestToView.notes}</p>
                    </div>
                  )}
                </div>
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRequestToView(null)}>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
