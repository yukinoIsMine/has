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
  Dumbbell,
  Search,
  LogIn,
  LogOut
} from 'lucide-react';
import { useFitnessEquipment } from '@/hooks/useFitnessEquipment';
import { useFitnessAccess } from '@/hooks/useFitnessAccess';
import { FitnessEquipment, FitnessAccess, FitnessEquipmentStatus } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { FitnessEquipmentDialog } from '@/components/fitness/FitnessEquipmentDialog';
import { FitnessAccessDialog } from '@/components/fitness/FitnessAccessDialog';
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

const statusColors: Record<FitnessEquipmentStatus, string> = {
  available: 'bg-green-100 text-green-800 border-green-200',
  in_use: 'bg-blue-100 text-blue-800 border-blue-200',
  maintenance: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  out_of_order: 'bg-red-100 text-red-800 border-red-200',
};

export default function FitnessPage() {
  const { equipment, loading: equipmentLoading, deleteEquipment } = useFitnessEquipment();
  const { accessRecords, loading: accessLoading } = useFitnessAccess();
  const [activeTab, setActiveTab] = useState('equipment');
  const [isEquipmentDialogOpen, setIsEquipmentDialogOpen] = useState(false);
  const [isAccessDialogOpen, setIsAccessDialogOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<FitnessEquipment | null>(null);
  const [editingAccess, setEditingAccess] = useState<FitnessAccess | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [equipmentToDelete, setEquipmentToDelete] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleEditEquipment = (eq: FitnessEquipment) => {
    setEditingEquipment(eq);
    setIsEquipmentDialogOpen(true);
  };

  const handleDeleteEquipment = async () => {
    if (!equipmentToDelete) return;
    try {
      await deleteEquipment(equipmentToDelete);
      toast.success('Equipment deleted successfully');
      setDeleteDialogOpen(false);
      setEquipmentToDelete(null);
    } catch {
      toast.error('Failed to delete equipment');
    }
  };

  const handleCheckIn = () => {
    setEditingAccess(null);
    setIsAccessDialogOpen(true);
  };

  const handleCheckOut = (access: FitnessAccess) => {
    setEditingAccess(access);
    setIsAccessDialogOpen(true);
  };

  const filteredEquipment = equipment.filter(eq =>
    eq.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    eq.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    eq.brand?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredAccess = accessRecords.filter(access =>
    access.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    access.guestRoomNumber?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeAccess = accessRecords.filter(a => !a.checkOutTime);
  const stats = {
    totalEquipment: equipment.length,
    availableEquipment: equipment.filter(e => e.status === 'available').length,
    inUseEquipment: equipment.filter(e => e.status === 'in_use').length,
    activeGuests: activeAccess.length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Fitness Center</h1>
            <p className="text-gray-600 mt-1">Manage gym equipment and guest access</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Equipment</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalEquipment}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.availableEquipment}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">In Use</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.inUseEquipment}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Guests</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.activeGuests}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="equipment">Equipment</TabsTrigger>
            <TabsTrigger value="access">Guest Access</TabsTrigger>
          </TabsList>

          <TabsContent value="equipment" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Equipment Management</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search equipment..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingEquipment(null);
                      setIsEquipmentDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Equipment
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {equipmentLoading ? (
                  <div className="text-center py-12">Loading equipment...</div>
                ) : filteredEquipment.length === 0 ? (
                  <div className="text-center py-12">
                    <Dumbbell className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {equipment.length === 0 ? 'No Equipment Yet' : 'No Equipment Found'}
                    </h3>
                    <p className="text-gray-600 mb-4">
                      {equipment.length === 0 
                        ? 'Get started by adding your first equipment'
                        : 'Try adjusting your search'}
                    </p>
                    {equipment.length === 0 && (
                      <Button onClick={() => setIsEquipmentDialogOpen(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Your First Equipment
                      </Button>
                    )}
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Brand/Model</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredEquipment.map((eq) => (
                        <TableRow key={eq.id}>
                          <TableCell className="font-medium">{eq.name}</TableCell>
                          <TableCell className="capitalize">{eq.category}</TableCell>
                          <TableCell>
                            {eq.brand && eq.model ? `${eq.brand} ${eq.model}` : eq.brand || eq.model || '-'}
                          </TableCell>
                          <TableCell>{eq.location || '-'}</TableCell>
                          <TableCell>
                            <Badge className={statusColors[eq.status]} variant="outline">
                              {eq.status.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditEquipment(eq)}
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => {
                                  setEquipmentToDelete(eq.id);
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
                        <TableHead>Room</TableHead>
                        <TableHead>Access Type</TableHead>
                        <TableHead>Check In</TableHead>
                        <TableHead>Check Out</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAccess.map((access) => (
                        <TableRow key={access.id}>
                          <TableCell className="font-medium">{access.guestName}</TableCell>
                          <TableCell>{access.guestRoomNumber || '-'}</TableCell>
                          <TableCell className="capitalize">{access.accessType}</TableCell>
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
      <FitnessEquipmentDialog
        open={isEquipmentDialogOpen}
        onOpenChange={(open) => {
          setIsEquipmentDialogOpen(open);
          if (!open) setEditingEquipment(null);
        }}
        equipment={editingEquipment}
      />

      <FitnessAccessDialog
        open={isAccessDialogOpen}
        onOpenChange={(open) => {
          setIsAccessDialogOpen(open);
          if (!open) setEditingAccess(null);
        }}
        access={editingAccess}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this equipment. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setEquipmentToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEquipment} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
