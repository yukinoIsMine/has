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
  Trash2, 
  Waves,
  Search,
  LogIn,
  LogOut,
  Wrench,
  DollarSign
} from 'lucide-react';
import { usePools } from '@/hooks/usePools';
import { usePoolAccess } from '@/hooks/usePoolAccess';
import { usePoolMaintenance } from '@/hooks/usePoolMaintenance';
import { Pool, PoolAccess, PoolStatus } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { PoolFormDialog } from '@/components/pool/PoolFormDialog';
import { PoolAccessDialog } from '@/components/pool/PoolAccessDialog';
import { PoolMaintenanceDialog } from '@/components/pool/PoolMaintenanceDialog';
import { PoolPaymentDialog } from '@/components/pool/PoolPaymentDialog';
import { formatCurrency } from '@/lib/utils';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const statusColors: Record<PoolStatus, string> = {
  open: 'bg-green-100 text-green-800 border-green-200',
  closed: 'bg-gray-100 text-gray-800 border-gray-200',
  maintenance: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  emergency: 'bg-red-100 text-red-800 border-red-200',
};

export default function PoolPage() {
  const { pools, loading: poolsLoading, deletePool } = usePools();
  const { accessRecords, loading: accessLoading } = usePoolAccess();
  const { maintenanceRecords } = usePoolMaintenance();
  const [activeTab, setActiveTab] = useState('pools');
  const [isPoolDialogOpen, setIsPoolDialogOpen] = useState(false);
  const [isAccessDialogOpen, setIsAccessDialogOpen] = useState(false);
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [editingPool, setEditingPool] = useState<Pool | null>(null);
  const [editingAccess, setEditingAccess] = useState<PoolAccess | null>(null);
  const [paymentAccess, setPaymentAccess] = useState<PoolAccess | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [poolToDelete, setPoolToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPoolForMaintenance, setSelectedPoolForMaintenance] = useState<string | null>(null);

  const handleEditPool = (pool: Pool) => {
    setEditingPool(pool);
    setIsPoolDialogOpen(true);
  };

  const handleDeletePool = async () => {
    if (!poolToDelete) return;
    try {
      await deletePool(poolToDelete);
      toast.success('Pool deleted successfully');
      setDeleteDialogOpen(false);
      setPoolToDelete(null);
    } catch {
      toast.error('Failed to delete pool');
    }
  };

  const handleCheckIn = () => {
    setEditingAccess(null);
    setIsAccessDialogOpen(true);
  };

  const handleCheckOut = (access: PoolAccess) => {
    setEditingAccess(access);
    setIsAccessDialogOpen(true);
  };

  const handleLogMaintenance = (poolId?: string) => {
    setSelectedPoolForMaintenance(poolId || null);
    setIsMaintenanceDialogOpen(true);
  };

  const handleProcessPayment = (access: PoolAccess) => {
    setPaymentAccess(access);
    setIsPaymentDialogOpen(true);
  };

  const filteredPools = pools.filter(pool =>
    pool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pool.location.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredAccess = accessRecords.filter(access =>
    access.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    access.guestRoomNumber?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeAccess = accessRecords.filter(a => !a.checkOutTime);
  
  // Calculate actual occupancy for each pool from active access records
  const poolOccupancyMap = new Map<string, number>();
  activeAccess.forEach(access => {
    const current = poolOccupancyMap.get(access.poolId) || 0;
    poolOccupancyMap.set(access.poolId, current + (access.numberOfGuests || 0));
  });

  const stats = {
    totalPools: pools.length,
    openPools: pools.filter(p => p.status === 'open').length,
    totalOccupancy: Array.from(poolOccupancyMap.values()).reduce((sum, occ) => sum + occ, 0),
    totalCapacity: pools.reduce((sum, p) => sum + p.capacity, 0),
    activeGuests: activeAccess.reduce((sum, a) => sum + a.numberOfGuests, 0),
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Swimming Pool</h1>
            <p className="text-gray-600 mt-1">Manage pools, guest access, and maintenance</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Pools</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalPools}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Open</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.openPools}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Occupancy</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalOccupancy}/{stats.totalCapacity}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Guests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.activeGuests}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Maintenance Records</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{maintenanceRecords.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="pools">Pools</TabsTrigger>
            <TabsTrigger value="access">Guest Access</TabsTrigger>
            <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
          </TabsList>

          <TabsContent value="pools" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Pool Management</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search pools..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingPool(null);
                      setIsPoolDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Pool
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {poolsLoading ? (
                  <div className="text-center py-12">Loading pools...</div>
                ) : filteredPools.length === 0 ? (
                  <div className="text-center py-12">
                    <Waves className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {pools.length === 0 ? 'No Pools Yet' : 'No Pools Found'}
                    </h3>
                    <p className="text-gray-600 mb-4">
                      {pools.length === 0 
                        ? 'Get started by adding your first pool'
                        : 'Try adjusting your search'}
                    </p>
                    {pools.length === 0 && (
                      <Button onClick={() => setIsPoolDialogOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Your First Pool
                      </Button>
                    )}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Occupancy</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Operating Hours</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPools.map((pool) => {
                        // Calculate actual occupancy from active access records
                        const actualOccupancy = poolOccupancyMap.get(pool.id) || 0;
                        return (
                        <TableRow key={pool.id}>
                          <TableCell className="font-medium">{pool.name}</TableCell>
                          <TableCell>{pool.location}</TableCell>
                          <TableCell>{actualOccupancy}/{pool.capacity}</TableCell>
                          <TableCell>
                            <Badge className={statusColors[pool.status]} variant="outline">
                              {pool.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{pool.operatingHours.open} - {pool.operatingHours.close}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditPool(pool)}
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleLogMaintenance(pool.id)}
                              >
                                <Wrench className="h-3 w-3 mr-1" />
                                Maintenance
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => {
                                  setPoolToDelete(pool.id);
                                  setDeleteDialogOpen(true);
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="access" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Guest Access</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search guests..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={handleCheckIn}>
                      <LogIn className="h-4 w-4 mr-2" />
                      Check In Guest
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {accessLoading ? (
                  <div className="text-center py-12">Loading access records...</div>
                ) : filteredAccess.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No access records found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Guest Name</TableHead>
                        <TableHead>Pool</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Guests</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>Check In</TableHead>
                        <TableHead>Check Out</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAccess.map((access) => {
                        const pool = pools.find(p => p.id === access.poolId);
                        return (
                          <TableRow key={access.id}>
                            <TableCell className="font-medium">{access.guestName}</TableCell>
                            <TableCell>{pool?.name || '-'}</TableCell>
                            <TableCell>{access.guestRoomNumber || '-'}</TableCell>
                            <TableCell>{access.numberOfGuests}</TableCell>
                            <TableCell>
                              {access.price !== undefined && access.price > 0 
                                ? formatCurrency(access.price)
                                : access.bookingId 
                                  ? <span className="text-green-600">Free</span>
                                  : '-'
                              }
                            </TableCell>
                            <TableCell>
                              {access.price !== undefined && access.price > 0 ? (
                                access.paid ? (
                                  <Badge className="bg-green-100 text-green-800" variant="outline">
                                    Paid ({access.paymentMethod || 'N/A'})
                                  </Badge>
                                ) : (
                                  <Badge className="bg-red-100 text-red-800" variant="outline">
                                    Unpaid
                                  </Badge>
                                )
                              ) : (
                                <Badge variant="outline">N/A</Badge>
                              )}
                            </TableCell>
                            <TableCell>{access.checkInTime.toLocaleString('en-US')}</TableCell>
                            <TableCell>
                              {access.checkOutTime ? access.checkOutTime.toLocaleString('en-US') : '-'}
                            </TableCell>
                            <TableCell>
                              <Badge variant={access.checkOutTime ? 'outline' : 'default'}>
                                {access.checkOutTime ? 'Checked Out' : 'Active'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                {!access.checkOutTime && access.price !== undefined && access.price > 0 && !access.paid && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleProcessPayment(access)}
                                    className="text-green-600 hover:text-green-700"
                                  >
                                    <DollarSign className="h-3 w-3 mr-1" />
                                    Pay
                                  </Button>
                                )}
                                {!access.checkOutTime && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleCheckOut(access)}
                                  >
                                    <LogOut className="h-3 w-3 mr-1" />
                                    Check Out
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="maintenance" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Maintenance Records</CardTitle>
                  <Button onClick={() => handleLogMaintenance()}>
                    <Plus className="h-4 w-4 mr-2" />
                    Log Maintenance
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {maintenanceRecords.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No maintenance records found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pool</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Chlorine</TableHead>
                        <TableHead>pH</TableHead>
                        <TableHead>Temperature</TableHead>
                        <TableHead>Performed By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {maintenanceRecords.map((record) => {
                        const pool = pools.find(p => p.id === record.poolId);
                        return (
                          <TableRow key={record.id}>
                            <TableCell className="font-medium">{pool?.name || '-'}</TableCell>
                            <TableCell className="capitalize">{record.maintenanceType.replace('_', ' ')}</TableCell>
                            <TableCell>{record.maintenanceDate.toLocaleDateString('en-US')}</TableCell>
                            <TableCell>{record.chlorineLevel ? `${record.chlorineLevel} ppm` : '-'}</TableCell>
                            <TableCell>{record.pHLevel || '-'}</TableCell>
                            <TableCell>{record.waterTemperature ? `${record.waterTemperature}°C` : '-'}</TableCell>
                            <TableCell>{record.performedByName || '-'}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialogs */}
      <PoolFormDialog
        open={isPoolDialogOpen}
        onOpenChange={(open) => {
          setIsPoolDialogOpen(open);
          if (!open) setEditingPool(null);
        }}
        pool={editingPool}
      />

      <PoolAccessDialog
        open={isAccessDialogOpen}
        onOpenChange={(open) => {
          setIsAccessDialogOpen(open);
          if (!open) setEditingAccess(null);
        }}
        access={editingAccess}
      />

      <PoolMaintenanceDialog
        open={isMaintenanceDialogOpen}
        onOpenChange={(open) => {
          setIsMaintenanceDialogOpen(open);
          if (!open) setSelectedPoolForMaintenance(null);
        }}
        poolId={selectedPoolForMaintenance || undefined}
      />

      <PoolPaymentDialog
        open={isPaymentDialogOpen}
        onOpenChange={(open) => {
          setIsPaymentDialogOpen(open);
          if (!open) setPaymentAccess(null);
        }}
        access={paymentAccess}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this pool. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPoolToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePool} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
