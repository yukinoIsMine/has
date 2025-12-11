'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Hotel as HotelIcon,
  BedDouble,
  Search,
  Info,
  Wine,
  Sparkles,
  Wrench,
  ClipboardCheck,
  Package,
  AlertTriangle
} from 'lucide-react';
import { useRooms } from '@/hooks/useRooms';
import { Room, RoomStatus, MaintenanceStatus } from '@/types';
import { MiniBarDialog } from '@/components/rooms/MiniBarDialog';
import { HousekeepingDialog } from '@/components/rooms/HousekeepingDialog';
import { MaintenanceDialog } from '@/components/rooms/MaintenanceDialog';
import { InspectionDialog } from '@/components/rooms/InspectionDialog';
import { AmenitiesDialog } from '@/components/rooms/AmenitiesDialog';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RoomFormDialog } from '@/components/rooms/RoomFormDialog';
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

const statusColors: Record<RoomStatus, string> = {
  available: 'bg-green-100 text-green-800 border-green-200',
  occupied: 'bg-blue-100 text-blue-800 border-blue-200',
  clean: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  dirty: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  inspect: 'bg-orange-100 text-orange-800 border-orange-200',
  maintenance: 'bg-red-100 text-red-800 border-red-200',
};

export default function RoomsPage() {
  const { rooms, loading, deleteRoom, updateRoomStatus } = useRooms();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<string | null>(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RoomStatus | 'all'>('all');
  
  // New dialog states
  const [miniBarDialogOpen, setMiniBarDialogOpen] = useState(false);
  const [housekeepingDialogOpen, setHousekeepingDialogOpen] = useState(false);
  const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
  const [inspectionDialogOpen, setInspectionDialogOpen] = useState(false);
  const [amenitiesDialogOpen, setAmenitiesDialogOpen] = useState(false);
  const [dialogRoom, setDialogRoom] = useState<Room | null>(null);

  const handleEdit = (room: Room) => {
    setEditingRoom(room);
    setIsFormOpen(true);
  };

  const handleDelete = async () => {
    if (!roomToDelete) return;
    try {
      await deleteRoom(roomToDelete);
      toast.success('Room deleted successfully');
      setDeleteDialogOpen(false);
      setRoomToDelete(null);
    } catch {
      toast.error('Failed to delete room');
    }
  };

  const handleStatusChange = async (roomId: string, newStatus: RoomStatus) => {
    try {
      await updateRoomStatus(roomId, newStatus);
      toast.success('Room status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  const openMiniBarDialog = (room: Room) => {
    setDialogRoom(room);
    setMiniBarDialogOpen(true);
  };

  const openHousekeepingDialog = (room: Room) => {
    setDialogRoom(room);
    setHousekeepingDialogOpen(true);
  };

  const openMaintenanceDialog = (room: Room) => {
    setDialogRoom(room);
    setMaintenanceDialogOpen(true);
  };

  const openInspectionDialog = (room: Room) => {
    setDialogRoom(room);
    setInspectionDialogOpen(true);
  };

  const openAmenitiesDialog = (room: Room) => {
    setDialogRoom(room);
    setAmenitiesDialogOpen(true);
  };

  const needsMiniBarRestock = (room: Room) => {
    return !room.miniBar || room.miniBar.length === 0 || 
           room.miniBar.every(item => item.quantity < 2);
  };

  const maintenanceStatusColors: Record<MaintenanceStatus, string> = {
    ok: 'bg-green-100 text-green-800 border-green-200',
    needs_attention: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    under_maintenance: 'bg-red-100 text-red-800 border-red-200',
  };

  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         room.type.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || room.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: rooms.length,
    available: rooms.filter(r => r.status === 'available').length,
    occupied: rooms.filter(r => r.status === 'occupied').length,
    maintenance: rooms.filter(r => r.status === 'maintenance').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Rooms</h1>
            <p className="text-gray-600 mt-1">Manage hotel rooms and their status</p>
          </div>
          <Button onClick={() => {
            setEditingRoom(null);
            setIsFormOpen(true);
          }}>
            <Plus className="h-4 w-4 mr-2" />
            Add Room
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Rooms</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.available}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Occupied</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.occupied}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Maintenance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.maintenance}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search by room number or type..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as RoomStatus | 'all')}>
                <SelectTrigger className="w-full md:w-48">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="occupied">Occupied</SelectItem>
                  <SelectItem value="clean">Clean</SelectItem>
                  <SelectItem value="dirty">Dirty</SelectItem>
                  <SelectItem value="inspect">Inspect</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Rooms Grid */}
        {loading ? (
          <div className="text-center py-12">Loading rooms...</div>
        ) : filteredRooms.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <HotelIcon className="h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {rooms.length === 0 ? 'No Rooms Yet' : 'No Rooms Found'}
              </h3>
              <p className="text-gray-600 mb-4">
                {rooms.length === 0 
                  ? 'Get started by adding your first room'
                  : 'Try adjusting your search or filters'}
              </p>
              {rooms.length === 0 && (
                <Button onClick={() => setIsFormOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Room
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredRooms.map((room) => (
              <Card key={room.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-xl font-bold">Room {room.number}</CardTitle>
                      <p className="text-sm text-gray-600 capitalize mt-1">
                        <BedDouble className="inline h-3 w-3 mr-1" />
                        {room.type}
                      </p>
                    </div>
                    <Badge className={statusColors[room.status]} variant="outline">
                      {room.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Floor:</span>
                    <span className="font-medium">{room.floor}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Price:</span>
                    <span className="font-bold text-lg">{formatCurrency(room.price)}</span>
                  </div>

                  {/* Indicators */}
                  <div className="flex flex-wrap gap-1">
                    {needsMiniBarRestock(room) && (
                      <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                        <Wine className="h-3 w-3 mr-1" />
                        Restock Mini-bar
                      </Badge>
                    )}
                    {room.maintenanceStatus && room.maintenanceStatus !== 'ok' && (
                      <Badge variant="outline" className={`text-xs ${maintenanceStatusColors[room.maintenanceStatus]}`}>
                        <AlertTriangle className="h-3 w-3 mr-1" />
                        {room.maintenanceStatus === 'needs_attention' ? 'Needs Attention' : 'Maintenance'}
                      </Badge>
                    )}
                    {room.lastInspection && (
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                        <ClipboardCheck className="h-3 w-3 mr-1" />
                        {new Date(room.lastInspection).toLocaleDateString()}
                      </Badge>
                    )}
                  </div>
                  
                  {/* Description Preview */}
                  {room.description && (
                    <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded border">
                      <p className="line-clamp-2">{room.description}</p>
                    </div>
                  )}
                  
                  {/* Status Quick Actions */}
                  <div className="pt-2">
                    <Select
                      value={room.status}
                      onValueChange={(value) => handleStatusChange(room.id, value as RoomStatus)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="occupied">Occupied</SelectItem>
                        <SelectItem value="clean">Clean</SelectItem>
                        <SelectItem value="dirty">Dirty</SelectItem>
                        <SelectItem value="inspect">Inspect</SelectItem>
                        <SelectItem value="maintenance">Maintenance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Room Management Actions */}
                  <div className="grid grid-cols-3 gap-1 pt-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => openMiniBarDialog(room)}
                      title="Mini-bar"
                    >
                      <Wine className="h-3 w-3" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => openHousekeepingDialog(room)}
                      title="Housekeeping"
                    >
                      <Sparkles className="h-3 w-3" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => openMaintenanceDialog(room)}
                      title="Maintenance"
                    >
                      <Wrench className="h-3 w-3" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => openInspectionDialog(room)}
                      title="Inspection"
                    >
                      <ClipboardCheck className="h-3 w-3" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => openAmenitiesDialog(room)}
                      title="Amenities"
                    >
                      <Package className="h-3 w-3" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-xs px-2"
                      onClick={() => handleEdit(room)}
                      title="Edit Room"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                  </div>

                  {/* Additional Actions */}
                  <div className="flex gap-2 pt-2 border-t">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => {
                        setSelectedRoom(room);
                        setDetailsDialogOpen(true);
                      }}
                    >
                      <Info className="h-3 w-3 mr-1" />
                      Details
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => {
                        setRoomToDelete(room.id);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Room Form Dialog */}
      <RoomFormDialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingRoom(null);
        }}
        room={editingRoom}
      />

      {/* Room Details Dialog */}
      <AlertDialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">Room {selectedRoom?.number} Details</AlertDialogTitle>
          </AlertDialogHeader>
          {selectedRoom && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Room Number</p>
                  <p className="text-lg font-semibold">{selectedRoom.number}</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Status</p>
                  <Badge className={statusColors[selectedRoom.status]} variant="outline">
                    {selectedRoom.status}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Room Type</p>
                  <p className="text-lg font-semibold capitalize">{selectedRoom.type}</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Floor</p>
                  <p className="text-lg font-semibold">{selectedRoom.floor}</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Price per Night</p>
                  <p className="text-lg font-bold text-green-600">{formatCurrency(selectedRoom.price)}</p>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">Max Occupancy</p>
                  <p className="text-lg font-semibold">{selectedRoom.maxOccupancy} guests</p>
                </div>
              </div>
              
              {selectedRoom.description && (
                <div className="space-y-2 pt-4 border-t">
                  <p className="text-sm text-gray-600 font-medium">Description</p>
                  <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-3 rounded">
                    {selectedRoom.description}
                  </p>
                </div>
              )}

              <div className="space-y-2 pt-4 border-t">
                <p className="text-sm text-gray-600 font-medium">Quick Actions</p>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setDetailsDialogOpen(false);
                      handleEdit(selectedRoom);
                    }}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit Room
                  </Button>
                  <Select
                    value={selectedRoom.status}
                    onValueChange={(value) => {
                      handleStatusChange(selectedRoom.id, value as RoomStatus);
                      setDetailsDialogOpen(false);
                    }}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="available">Available</SelectItem>
                      <SelectItem value="occupied">Occupied</SelectItem>
                      <SelectItem value="clean">Clean</SelectItem>
                      <SelectItem value="dirty">Dirty</SelectItem>
                      <SelectItem value="inspect">Inspect</SelectItem>
                      <SelectItem value="maintenance">Maintenance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedRoom(null)}>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this room. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRoomToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* New Feature Dialogs */}
      <MiniBarDialog
        open={miniBarDialogOpen}
        onOpenChange={setMiniBarDialogOpen}
        room={dialogRoom}
      />

      <HousekeepingDialog
        open={housekeepingDialogOpen}
        onOpenChange={setHousekeepingDialogOpen}
        room={dialogRoom}
      />

      <MaintenanceDialog
        open={maintenanceDialogOpen}
        onOpenChange={setMaintenanceDialogOpen}
        room={dialogRoom}
      />

      <InspectionDialog
        open={inspectionDialogOpen}
        onOpenChange={setInspectionDialogOpen}
        room={dialogRoom}
      />

      <AmenitiesDialog
        open={amenitiesDialogOpen}
        onOpenChange={setAmenitiesDialogOpen}
        room={dialogRoom}
      />
    </DashboardLayout>
  );
}
