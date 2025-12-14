'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Shirt, Search, Edit, Trash2 } from 'lucide-react';
import { useLaundryServices } from '@/hooks/useLaundryServices';
import { LaundryService, LaundryStatus } from '@/types';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { LaundryServiceFormDialog } from '@/components/laundry/LaundryServiceFormDialog';
import { formatCurrency } from '@/lib/utils';

const statusColors: Record<LaundryStatus, string> = {
  requested: 'bg-yellow-100 text-yellow-800',
  picked_up: 'bg-blue-100 text-blue-800',
  in_progress: 'bg-orange-100 text-orange-800',
  ready: 'bg-green-100 text-green-800',
  delivered: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function LaundryPage() {
  const { services, loading, updateServiceStatus, deleteService } = useLaundryServices();
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<LaundryService | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<string | null>(null);

  const filteredServices = services.filter(s =>
    s.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.roomNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = useMemo(() => {
    const total = services.length;
    const pending = services.filter(s => ['requested', 'picked_up', 'in_progress'].includes(s.status)).length;
    const ready = services.filter(s => s.status === 'ready').length;
    const delivered = services.filter(s => s.status === 'delivered').length;
    
    // Calculate revenue from delivered services
    // Only count services that are paid (cash/card) or have no bookingId
    // Services charged to room are counted in room revenue
    const revenue = services
      .filter(s => s.status === 'delivered')
      .reduce((sum, s) => {
        const serviceTotal = Number(s.total) || 0;
        
        // Skip if charged to room with bookingId (already counted in room revenue)
        if (s.paymentMethod === 'charge_to_room' && s.bookingId) {
          return sum;
        }
        
        // Count if paid (cash/card) or no bookingId
        if (s.paid || !s.bookingId) {
          return sum + serviceTotal;
        }
        
        return sum;
      }, 0);

    return {
      total,
      pending,
      ready,
      delivered,
      revenue,
    };
  }, [services]);

  const handleCreate = () => {
    setEditingService(null);
    setIsDialogOpen(true);
  };

  const handleEdit = (service: LaundryService) => {
    setEditingService(service);
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!serviceToDelete) return;
    try {
      await deleteService(serviceToDelete);
      toast.success('Laundry service deleted successfully');
      setDeleteDialogOpen(false);
      setServiceToDelete(null);
    } catch (err) {
      toast.error('Failed to delete laundry service');
    }
  };

  const handleStatusUpdate = async (id: string, status: LaundryStatus) => {
    try {
      await updateServiceStatus(id, status);
      toast.success('Service status updated successfully');
    } catch (err) {
      toast.error('Failed to update service status');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Laundry Service</h1>
          <p className="text-gray-600 mt-1">Manage laundry and dry cleaning services</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Services</CardTitle>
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
              <CardTitle className="text-sm font-medium text-gray-600">Ready</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.ready}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Delivered</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-600">{stats.delivered}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{formatCurrency(stats.revenue)}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Service Requests</CardTitle>
              <div className="flex items-center gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search services..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                <Button onClick={handleCreate}>
                  <Plus className="h-4 w-4 mr-2" />
                  New Service
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : filteredServices.length === 0 ? (
              <div className="text-center py-12">
                <Shirt className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No services found</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Guest</TableHead>
                    <TableHead>Room</TableHead>
                    <TableHead>Service Type</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredServices.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell className="font-medium">{service.guestName}</TableCell>
                      <TableCell>{service.roomNumber}</TableCell>
                      <TableCell className="capitalize">{service.serviceType.replace('_', ' ')}</TableCell>
                      <TableCell>{service.items.length} items</TableCell>
                      <TableCell>{formatCurrency(service.total)}</TableCell>
                      <TableCell>
                        <Badge className={statusColors[service.status]} variant="outline">
                          {service.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {service.status === 'requested' && (
                            <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(service.id, 'picked_up')}>
                              Pick Up
                            </Button>
                          )}
                          {service.status === 'picked_up' && (
                            <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(service.id, 'in_progress')}>
                              Start
                            </Button>
                          )}
                          {service.status === 'in_progress' && (
                            <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(service.id, 'ready')}>
                              Mark Ready
                            </Button>
                          )}
                          {service.status === 'ready' && (
                            <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(service.id, 'delivered')}>
                              Mark Delivered
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(service)}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => {
                              setServiceToDelete(service.id);
                              setDeleteDialogOpen(true);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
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

      {/* Dialogs */}
      <LaundryServiceFormDialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setEditingService(null);
        }}
        service={editingService}
        onSuccess={() => {
          setIsDialogOpen(false);
          setEditingService(null);
        }}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setDeleteDialogOpen(false);
          setServiceToDelete(null);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this laundry service. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteDialogOpen(false);
              setServiceToDelete(null);
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
