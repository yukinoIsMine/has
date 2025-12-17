'use client';

import { useState, useEffect } from 'react';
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
  Shield
} from 'lucide-react';
import { collection, query, where, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { StaffFormDialog } from '@/components/staff/StaffFormDialog';
import { useCustomRoles } from '@/hooks/useCustomRoles';
import { CustomRole } from '@/types';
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
  role: 'super_admin' | null;
  customRoleId?: string | null;
  hotelId?: string;
  createdAt: Date;
}

export default function StaffPage() {
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();
  const { roles: customRoles } = useCustomRoles();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [roleMap, setRoleMap] = useState<Record<string, CustomRole>>({});
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState<string | null>(null);

  // Build role map
  useEffect(() => {
    const map: Record<string, CustomRole> = {};
    customRoles.forEach((role) => {
      map[role.id] = role;
    });
    queueMicrotask(() => setRoleMap(map));
  }, [customRoles]);

  useEffect(() => {
    if (!selectedHotel || !user) {
      queueMicrotask(() => {
        setStaff([]);
        setLoading(false);
      });
      return;
    }
    
    queueMicrotask(() => setLoading(true));

    try {
      // Fetch staff for the selected hotel only
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('hotelId', '==', selectedHotel.id));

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

      return () => {
        unsubscribeStaff();
      };
    } catch (error) {
      console.error('Error setting up listeners:', error);
      toast.error('Failed to initialize data listeners.');
      queueMicrotask(() => setLoading(false));
    }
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

  const getRoleName = (member: StaffMember): string => {
    if (member.role === 'super_admin') return 'Super Admin';
    if (member.customRoleId && roleMap[member.customRoleId]) {
      return roleMap[member.customRoleId].name;
    }
    return 'No Role Assigned';
  };

  const getRoleBadgeColor = (member: StaffMember): string => {
    if (member.role === 'super_admin') return 'bg-purple-100 text-purple-800 border-purple-200';
    if (member.customRoleId) return 'bg-blue-100 text-blue-800 border-blue-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const stats = {
    total: staff.length,
    withRole: staff.filter(s => s.role === 'super_admin' || s.customRoleId).length,
    withoutRole: staff.filter(s => s.role !== 'super_admin' && !s.customRoleId).length,
    superAdmin: staff.filter(s => s.role === 'super_admin').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Staff Management</h1>
            <p className="text-gray-600 mt-1">
              Manage staff for {selectedHotel?.name || 'selected hotel'}
            </p>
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
              <CardTitle className="text-sm font-medium text-gray-600">With Role</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.withRole}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending Assignment</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.withoutRole}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Super Admin</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.superAdmin}</div>
            </CardContent>
          </Card>
        </div>

        {/* Staff Table */}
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
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Staff Members
                <Badge variant="outline" className="ml-2">
                  {staff.length} {staff.length === 1 ? 'member' : 'members'}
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
                  {staff.map((member) => (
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
                        <Badge className={getRoleBadgeColor(member)} variant="outline">
                          <Shield className="h-3 w-3 mr-1" />
                          {getRoleName(member)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {user?.role === 'super_admin' || (user?.customRoleId && roleMap[user.customRoleId]?.permissions.staff) ? (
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
