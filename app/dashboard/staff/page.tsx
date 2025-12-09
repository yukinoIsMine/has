'use client';

import { useState, useEffect, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Users,
  Mail,
  Shield,
  Building2
} from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { StaffFormDialog } from '@/components/staff/StaffFormDialog';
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

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'manager' | 'reception' | 'staff';
  hotelId?: string;
  createdAt: Date;
}

interface Hotel {
  id: string;
  name: string;
  address: string;
}

const roleColors = {
  super_admin: 'bg-purple-100 text-purple-800 border-purple-200',
  manager: 'bg-blue-100 text-blue-800 border-blue-200',
  reception: 'bg-green-100 text-green-800 border-green-200',
  staff: 'bg-gray-100 text-gray-800 border-gray-200',
};

const roleLabels = {
  super_admin: 'Super Admin',
  manager: 'Manager',
  reception: 'Reception',
  staff: 'Staff',
};

export default function StaffPage() {
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedHotel || !user) {
      setStaff([]);
      setHotels([]);
      return;
    }
    
    setLoading(true);

    const unsubscribers: (() => void)[] = [];

    try {
      // Fetch all hotels (only for super admin) with real-time listener
      if (user.role === 'super_admin') {
        const hotelsRef = collection(db, 'hotels');
        const unsubscribeHotels = onSnapshot(
          hotelsRef,
          (snapshot) => {
            const hotelsData: Hotel[] = snapshot.docs.map(doc => ({
              id: doc.id,
              name: doc.data().name,
              address: doc.data().address,
            }));
            setHotels(hotelsData);
          },
          (error) => {
            console.error('Error fetching hotels:', error);
            toast.error('Failed to load hotels.');
          }
        );
        unsubscribers.push(unsubscribeHotels);
      } else {
        // For managers, just set their current hotel
        setHotels([{
          id: selectedHotel.id,
          name: selectedHotel.name,
          address: selectedHotel.address,
        }]);
      }

      // Fetch staff with real-time listener
      const usersRef = collection(db, 'users');
      let q;
      
      if (user.role === 'super_admin') {
        // Super admin sees all users
        q = query(usersRef);
      } else {
        // Managers see only their hotel staff
        q = query(usersRef, where('hotelId', '==', selectedHotel.id));
      }

      const unsubscribeStaff = onSnapshot(
        q,
        (snapshot) => {
          const staffData: StaffMember[] = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
          } as StaffMember));

          setStaff(staffData);
          setLoading(false);
        },
        (error) => {
          console.error('Error fetching staff:', error);
          toast.error('Failed to load staff. Check Firestore security rules.');
          setLoading(false);
        }
      );
      unsubscribers.push(unsubscribeStaff);
    } catch (error) {
      console.error('Error setting up listeners:', error);
      toast.error('Failed to initialize data listeners.');
      setLoading(false);
    }

    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe());
    };
  }, [selectedHotel, user]);

  const handleEdit = (member: StaffMember) => {
    setEditingStaff(member);
    setIsFormOpen(true);
  };

  const handleDelete = async () => {
    if (!staffToDelete) return;
    
    try {
      await deleteDoc(doc(db, 'users', staffToDelete));
      toast.success('Staff member removed successfully');
      setDeleteDialogOpen(false);
      setStaffToDelete(null);
      // Real-time listener will automatically update the staff list
    } catch (error) {
      console.error('Error deleting staff:', error);
      toast.error('Failed to remove staff member');
    }
  };

  // Group staff by hotel
  const staffByHotel = useMemo(() => {
    const grouped: Record<string, StaffMember[]> = {};
    
    staff.forEach(member => {
      if (member.role === 'super_admin' || !member.hotelId) {
        // Unassigned or super admin
        if (!grouped['unassigned']) grouped['unassigned'] = [];
        grouped['unassigned'].push(member);
      } else {
        // Assigned to a hotel
        if (!grouped[member.hotelId]) grouped[member.hotelId] = [];
        grouped[member.hotelId].push(member);
      }
    });

    return grouped;
  }, [staff]);

  const stats = {
    total: staff.length,
    managers: staff.filter(s => s.role === 'manager').length,
    reception: staff.filter(s => s.role === 'reception').length,
    staff: staff.filter(s => s.role === 'staff').length,
  };

  const StaffTable = ({ members, hotelName }: { members: StaffMember[], hotelName: string }) => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          {hotelName}
          <Badge variant="outline" className="ml-2">
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-medium">{member.name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Mail className="h-4 w-4" />
                    {member.email}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className={roleColors[member.role]} variant="outline">
                    <Shield className="h-3 w-3 mr-1" />
                    {roleLabels[member.role]}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {user?.role === 'super_admin' || user?.role === 'manager' ? (
                    <div className="flex gap-2 justify-end">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => handleEdit(member)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => {
                          setStaffToDelete(member.id);
                          setDeleteDialogOpen(true);
                        }}
                        disabled={member.id === user?.uid}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Staff Management</h1>
            <p className="text-gray-600 mt-1">Manage hotel staff organized by location</p>
          </div>
          <Button onClick={() => {
            setEditingStaff(null);
            setIsFormOpen(true);
          }}>
            <Plus className="h-4 w-4 mr-2" />
            How to Add Staff
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Managers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.managers}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Reception</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.reception}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-600">{stats.staff}</div>
            </CardContent>
          </Card>
        </div>

        {/* Staff Tables Organized by Hotel */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              Loading staff...
            </CardContent>
          </Card>
        ) : staff.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Users className="h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Staff Members Yet</h3>
              <p className="text-gray-600 mb-4">Add staff members to manage your hotel</p>
              <Button onClick={() => setIsFormOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Staff Member
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Staff by Hotel */}
            {hotels.map(hotel => {
              const hotelStaff = staffByHotel[hotel.id];
              if (!hotelStaff || hotelStaff.length === 0) return null;
              
              return (
                <StaffTable 
                  key={hotel.id}
                  members={hotelStaff}
                  hotelName={hotel.name}
                />
              );
            })}

            {/* Unassigned Staff */}
            {staffByHotel['unassigned'] && staffByHotel['unassigned'].length > 0 && (
              <StaffTable 
                members={staffByHotel['unassigned']}
                hotelName="Unassigned / Super Admins"
              />
            )}
          </div>
        )}
      </div>

      {/* Staff Form Dialog */}
      <StaffFormDialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) {
            setEditingStaff(null);
            // Real-time listener will automatically update the staff list
          }
        }}
        staff={editingStaff}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this staff member from the system. They will lose access to the application.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setStaffToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Remove Staff
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
