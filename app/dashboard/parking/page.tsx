'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Car, Search, Edit, Trash2, LogOut } from 'lucide-react';
import { useParkingSpaces } from '@/hooks/useParkingSpaces';
import { useParkingRecords } from '@/hooks/useParkingRecords';
import { ParkingSpace, ParkingRecord, ParkingStatus } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { ParkingSpaceDialog } from '@/components/parking/ParkingSpaceDialog';
import { ParkingRecordDialog } from '@/components/parking/ParkingRecordDialog';

const statusColors: Record<ParkingStatus, string> = {
  available: 'bg-green-100 text-green-800',
  occupied: 'bg-blue-100 text-blue-800',
  reserved: 'bg-yellow-100 text-yellow-800',
  maintenance: 'bg-red-100 text-red-800',
};

export default function ParkingPage() {
  const { spaces, loading: spacesLoading, deleteSpace, updateSpace } = useParkingSpaces();
  const { records, loading: recordsLoading, deleteRecord, updateRecord } = useParkingRecords();
  const [activeTab, setActiveTab] = useState('spaces');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSpaceDialogOpen, setIsSpaceDialogOpen] = useState(false);
  const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState<ParkingSpace | null>(null);
  const [editingRecord, setEditingRecord] = useState<ParkingRecord | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [spaceToDelete, setSpaceToDelete] = useState<string | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);

  const filteredSpaces = spaces.filter(s => s.spaceNumber.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredRecords = records.filter(r =>
    r.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.licensePlate.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    totalSpaces: spaces.length,
    availableSpaces: spaces.filter(s => s.status === 'available').length,
    occupiedSpaces: spaces.filter(s => s.status === 'occupied').length,
    activeRecords: records.filter(r => !r.exitTime).length,
  };

  const handleEditSpace = (space: ParkingSpace) => {
    setEditingSpace(space);
    setIsSpaceDialogOpen(true);
  };

  const handleDeleteSpace = async () => {
    if (!spaceToDelete) return;
    try {
      await deleteSpace(spaceToDelete);
      toast.success('Parking space deleted successfully');
      setDeleteDialogOpen(false);
      setSpaceToDelete(null);
    } catch {
      toast.error('Failed to delete parking space');
    }
  };

  const handleEditRecord = (record: ParkingRecord) => {
    setEditingRecord(record);
    setIsRecordDialogOpen(true);
  };

  const handleDirectCheckOut = async (record: ParkingRecord) => {
    try {
      const exitTime = new Date();
      
      // Update parking record first
      await updateRecord(record.id, {
        exitTime,
        totalFee: 0,
      });

      // Update parking space if assigned - try by spaceId first, then by spaceNumber
      let spaceToUpdate = null;
      
      if (record.spaceId) {
        spaceToUpdate = spaces.find(s => s.id === record.spaceId);
      }
      
      // If not found by spaceId, try to find by spaceNumber
      if (!spaceToUpdate && record.spaceNumber) {
        spaceToUpdate = spaces.find(s => s.spaceNumber === record.spaceNumber);
      }
      
      if (spaceToUpdate) {
        try {
          console.log('Updating parking space:', spaceToUpdate.id, 'to available');
          await updateSpace(spaceToUpdate.id, {
            status: 'available',
            currentVehicleId: undefined,
          });
          console.log('Parking space updated successfully');
        } catch (spaceError) {
          console.error('Error updating parking space:', spaceError);
          // Don't fail the entire check-out if space update fails
          toast.error('Vehicle checked out, but failed to update parking space status');
          return;
        }
      } else {
        console.warn('Parking space not found for record:', {
          spaceId: record.spaceId,
          spaceNumber: record.spaceNumber,
          availableSpaces: spaces.length
        });
      }

      toast.success('Vehicle checked out successfully');
    } catch (error) {
      console.error('Check-out error:', error);
      toast.error(`Failed to check out vehicle: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDeleteRecord = async () => {
    if (!recordToDelete) return;
    try {
      await deleteRecord(recordToDelete);
      toast.success('Parking record deleted successfully');
      setDeleteDialogOpen(false);
      setRecordToDelete(null);
    } catch {
      toast.error('Failed to delete parking record');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Parking Management</h1>
          <p className="text-gray-600 mt-1">Manage parking spaces and vehicle records</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Spaces</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalSpaces}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.availableSpaces}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Occupied</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.occupiedSpaces}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Vehicles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.activeRecords}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="spaces">Parking Spaces</TabsTrigger>
            <TabsTrigger value="records">Vehicle Records</TabsTrigger>
          </TabsList>

          <TabsContent value="spaces" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Parking Spaces</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search spaces..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingSpace(null);
                      setIsSpaceDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Space
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {spacesLoading ? (
                  <div className="text-center py-12">Loading...</div>
                ) : filteredSpaces.length === 0 ? (
                  <div className="text-center py-12">
                    <Car className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No spaces found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Space Number</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSpaces.map((space) => (
                        <TableRow key={space.id}>
                          <TableCell className="font-medium">{space.spaceNumber}</TableCell>
                          <TableCell className="capitalize">{space.type.replace('_', ' ')}</TableCell>
                          <TableCell>{space.location || '-'}</TableCell>
                          <TableCell>
                            <Badge className={statusColors[space.status]} variant="outline">
                              {space.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditSpace(space)}
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => {
                                  setSpaceToDelete(space.id);
                                  setRecordToDelete(null);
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

          <TabsContent value="records" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Vehicle Records</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search records..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={() => {
                      setEditingRecord(null);
                      setIsRecordDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      Register Vehicle
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {recordsLoading ? (
                  <div className="text-center py-12">Loading...</div>
                ) : filteredRecords.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No records found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Guest</TableHead>
                        <TableHead>License Plate</TableHead>
                        <TableHead>Vehicle</TableHead>
                        <TableHead>Space</TableHead>
                        <TableHead>Entry Time</TableHead>
                        <TableHead>Exit Time</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((record) => {
                        const isActive = !record.exitTime;
                        return (
                        <TableRow key={record.id}>
                          <TableCell className="font-medium">{record.guestName}</TableCell>
                          <TableCell>{record.licensePlate}</TableCell>
                          <TableCell>{record.vehicleMake && record.vehicleModel ? `${record.vehicleMake} ${record.vehicleModel}` : '-'}</TableCell>
                          <TableCell>{record.spaceNumber || '-'}</TableCell>
                          <TableCell>{record.entryTime.toLocaleString('en-US')}</TableCell>
                          <TableCell>
                            {record.exitTime ? record.exitTime.toLocaleString('en-US') : (
                              <Badge variant="default" className="bg-green-100 text-green-800">
                                Active
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {isActive && (
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => handleDirectCheckOut(record)}
                                  className="bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                  <LogOut className="h-3 w-3 mr-1" />
                                  Check Out
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditRecord(record)}
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => {
                                  setRecordToDelete(record.id);
                                  setSpaceToDelete(null);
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
        </Tabs>
      </div>

      {/* Dialogs */}
      <ParkingSpaceDialog
        open={isSpaceDialogOpen}
        onOpenChange={(open) => {
          setIsSpaceDialogOpen(open);
          if (!open) setEditingSpace(null);
        }}
        space={editingSpace}
      />

      <ParkingRecordDialog
        open={isRecordDialogOpen}
        onOpenChange={(open) => {
          setIsRecordDialogOpen(open);
          if (!open) setEditingRecord(null);
        }}
        record={editingRecord}
      />

      {/* Delete Confirmation for Spaces */}
      <AlertDialog open={deleteDialogOpen && !!spaceToDelete} onOpenChange={(open) => {
        if (!open) {
          setDeleteDialogOpen(false);
          setSpaceToDelete(null);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this parking space. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteDialogOpen(false);
              setSpaceToDelete(null);
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSpace} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation for Records */}
      <AlertDialog open={deleteDialogOpen && !!recordToDelete} onOpenChange={(open) => {
        if (!open) {
          setDeleteDialogOpen(false);
          setRecordToDelete(null);
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this parking record. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setDeleteDialogOpen(false);
              setRecordToDelete(null);
            }}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteRecord} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
