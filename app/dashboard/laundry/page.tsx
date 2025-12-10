'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Shirt, Search } from 'lucide-react';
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
  const { services, loading, updateServiceStatus } = useLaundryServices();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredServices = services.filter(s =>
    s.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.roomNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: services.length,
    pending: services.filter(s => ['requested', 'picked_up', 'in_progress'].includes(s.status)).length,
    ready: services.filter(s => s.status === 'ready').length,
    delivered: services.filter(s => s.status === 'delivered').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Laundry Service</h1>
          <p className="text-gray-600 mt-1">Manage laundry and dry cleaning services</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
                <Button>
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
                            <Button variant="outline" size="sm" onClick={() => updateServiceStatus(service.id, 'picked_up')}>
                              Pick Up
                            </Button>
                          )}
                          {service.status === 'picked_up' && (
                            <Button variant="outline" size="sm" onClick={() => updateServiceStatus(service.id, 'in_progress')}>
                              Start
                            </Button>
                          )}
                          {service.status === 'in_progress' && (
                            <Button variant="outline" size="sm" onClick={() => updateServiceStatus(service.id, 'ready')}>
                              Mark Ready
                            </Button>
                          )}
                          {service.status === 'ready' && (
                            <Button variant="outline" size="sm" onClick={() => updateServiceStatus(service.id, 'delivered')}>
                              Mark Delivered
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
      </div>
    </DashboardLayout>
  );
}
