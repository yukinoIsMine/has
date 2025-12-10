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
  UtensilsCrossed,
  Search,
  CheckCircle2,
  X
} from 'lucide-react';
import { useRestaurantTables } from '@/hooks/useRestaurantTables';
import { useRestaurantReservations } from '@/hooks/useRestaurantReservations';
import { RestaurantTable, RestaurantReservation, TableStatus, ReservationStatus } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { TableFormDialog } from '@/components/restaurant/TableFormDialog';
import { ReservationFormDialog } from '@/components/restaurant/ReservationFormDialog';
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
import { useAuthStore } from '@/stores/authStore';

const statusColors: Record<TableStatus, string> = {
  available: 'bg-green-100 text-green-800',
  reserved: 'bg-yellow-100 text-yellow-800',
  occupied: 'bg-blue-100 text-blue-800',
  out_of_service: 'bg-red-100 text-red-800',
};

const reservationStatusColors: Record<ReservationStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-green-100 text-green-800',
  seated: 'bg-blue-100 text-blue-800',
  completed: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
  no_show: 'bg-orange-100 text-orange-800',
};

export default function RestaurantPage() {
  const { tables, loading: tablesLoading, deleteTable } = useRestaurantTables();
  const { reservations, loading: reservationsLoading, confirmReservation, seatReservation, completeReservation, cancelReservation, deleteReservation } = useRestaurantReservations();
  const [activeTab, setActiveTab] = useState('tables');
  const [isTableDialogOpen, setIsTableDialogOpen] = useState(false);
  const [isReservationDialogOpen, setIsReservationDialogOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [editingReservation, setEditingReservation] = useState<RestaurantReservation | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'table' | 'reservation', id: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuthStore();

  const handleEditTable = (table: RestaurantTable) => {
    setEditingTable(table);
    setIsTableDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      if (itemToDelete.type === 'table') {
        await deleteTable(itemToDelete.id);
        toast.success('Table deleted successfully');
      } else {
        await deleteReservation(itemToDelete.id);
        toast.success('Reservation deleted successfully');
      }
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleConfirmReservation = async (id: string) => {
    try {
      await confirmReservation(id, user?.uid || '');
      toast.success('Reservation confirmed');
    } catch {
      toast.error('Failed to confirm reservation');
    }
  };

  const handleSeatReservation = async (id: string) => {
    try {
      await seatReservation(id);
      toast.success('Guest seated');
    } catch {
      toast.error('Failed to seat guest');
    }
  };

  const handleCompleteReservation = async (id: string) => {
    try {
      await completeReservation(id);
      toast.success('Reservation completed');
    } catch {
      toast.error('Failed to complete reservation');
    }
  };

  const handleCancelReservation = async (id: string) => {
    try {
      await cancelReservation(id);
      toast.success('Reservation cancelled');
    } catch {
      toast.error('Failed to cancel reservation');
    }
  };

  const filteredTables = tables.filter(table =>
    table.tableNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    table.location?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredReservations = reservations.filter(reservation =>
    reservation.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    reservation.guestPhone.includes(searchQuery) ||
    reservation.guestRoomNumber?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    totalTables: tables.length,
    availableTables: tables.filter(t => t.status === 'available').length,
    totalReservations: reservations.length,
    todayReservations: reservations.filter(r => {
      const today = new Date();
      const resDate = new Date(r.reservationDate);
      return resDate.toDateString() === today.toDateString();
    }).length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Restaurant</h1>
            <p className="text-gray-600 mt-1">Manage tables and reservations</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Tables</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalTables}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.availableTables}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Reservations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalReservations}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.todayReservations}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="tables">Tables</TabsTrigger>
            <TabsTrigger value="reservations">Reservations</TabsTrigger>
          </TabsList>

          <TabsContent value="tables" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Table Management</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search tables..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingTable(null);
                      setIsTableDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Table
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {tablesLoading ? (
                  <div className="text-center py-12">Loading tables...</div>
                ) : filteredTables.length === 0 ? (
                  <div className="text-center py-12">
                    <UtensilsCrossed className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No tables found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Table Number</TableHead>
                        <TableHead>Capacity</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTables.map((table) => (
                        <TableRow key={table.id}>
                          <TableCell className="font-medium">{table.tableNumber}</TableCell>
                          <TableCell>{table.capacity}</TableCell>
                          <TableCell>{table.location || '-'}</TableCell>
                          <TableCell>
                            <Badge className={statusColors[table.status]} variant="outline">
                              {table.status.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => handleEditTable(table)}>
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700"
                                onClick={() => {
                                  setItemToDelete({ type: 'table', id: table.id });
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
          </TabsContent>

          <TabsContent value="reservations" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Reservations</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search reservations..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingReservation(null);
                      setIsReservationDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      New Reservation
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {reservationsLoading ? (
                  <div className="text-center py-12">Loading reservations...</div>
                ) : filteredReservations.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No reservations found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Guest</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Guests</TableHead>
                        <TableHead>Table</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredReservations.map((reservation) => (
                        <TableRow key={reservation.id}>
                          <TableCell className="font-medium">{reservation.guestName}</TableCell>
                          <TableCell>
                            {reservation.reservationDate.toLocaleDateString('en-US')} {reservation.reservationTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </TableCell>
                          <TableCell>{reservation.numberOfGuests}</TableCell>
                          <TableCell>{reservation.tableNumber || '-'}</TableCell>
                          <TableCell>
                            <Badge className={reservationStatusColors[reservation.status]} variant="outline">
                              {reservation.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {reservation.status === 'pending' && (
                                <Button variant="outline" size="sm" onClick={() => handleConfirmReservation(reservation.id)}>
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                  Confirm
                                </Button>
                              )}
                              {reservation.status === 'confirmed' && (
                                <Button variant="outline" size="sm" onClick={() => handleSeatReservation(reservation.id)}>
                                  Seat
                                </Button>
                              )}
                              {reservation.status === 'seated' && (
                                <Button variant="outline" size="sm" onClick={() => handleCompleteReservation(reservation.id)}>
                                  Complete
                                </Button>
                              )}
                              {!['completed', 'cancelled'].includes(reservation.status) && (
                                <Button variant="outline" size="sm" onClick={() => handleCancelReservation(reservation.id)}>
                                  <X className="h-3 w-3 mr-1" />
                                  Cancel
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
        </Tabs>
      </div>

      <TableFormDialog
        open={isTableDialogOpen}
        onOpenChange={(open) => {
          setIsTableDialogOpen(open);
          if (!open) setEditingTable(null);
        }}
        table={editingTable}
      />

      <ReservationFormDialog
        open={isReservationDialogOpen}
        onOpenChange={(open) => {
          setIsReservationDialogOpen(open);
          if (!open) setEditingReservation(null);
        }}
        reservation={editingReservation}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this {itemToDelete?.type}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setItemToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
