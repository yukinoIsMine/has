'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { collection, query, onSnapshot, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useHotels } from '@/hooks/useHotels';
import { toast } from 'sonner';
import { Loader2, Users, Mail, Building2 } from 'lucide-react';
import { Hotel } from '@/types';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | null;
  customRoleId?: string | null;
  hotelId?: string | null;
}

interface StaffAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StaffAssignmentDialog({ open, onOpenChange }: StaffAssignmentDialogProps) {
  const { hotels } = useHotels();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setStaff([]);
      return;
    }

    setLoading(true);

    try {
      // Fetch all staff members
      const usersRef = collection(db, 'users');
      const q = query(usersRef);

      const unsubscribeStaff = onSnapshot(
        q,
        (snapshot) => {
          const staffData: StaffMember[] = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            hotelId: doc.data().hotelId || null,
          } as StaffMember));

          // Sort: super_admins first, then by name
          staffData.sort((a, b) => {
            if (a.role === 'super_admin' && b.role !== 'super_admin') return -1;
            if (a.role !== 'super_admin' && b.role === 'super_admin') return 1;
            return a.name.localeCompare(b.name);
          });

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
      setLoading(false);
    }
  }, [open]);

  const handleAssignHotel = async (staffId: string, hotelId: string | null) => {
    setUpdating(staffId);
    try {
      const updateData: Record<string, unknown> = {
        hotelId: hotelId || null,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'users', staffId), updateData);
      toast.success('Staff assignment updated successfully');
    } catch (error) {
      console.error('Error updating staff assignment:', error);
      toast.error('Failed to update staff assignment');
    } finally {
      setUpdating(null);
    }
  };

  const getHotelName = (hotelId: string | null | undefined): string => {
    if (!hotelId) return 'Unassigned';
    const hotel = hotels.find(h => h.id === hotelId);
    return hotel?.name || 'Unknown Hotel';
  };

  const getStaffByHotel = () => {
    const grouped: Record<string, StaffMember[]> = {};
    
    staff.forEach(member => {
      const key = member.hotelId || 'unassigned';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(member);
    });

    return grouped;
  };

  const staffByHotel = getStaffByHotel();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Staff Assignment Management
          </DialogTitle>
          <DialogDescription>
            Assign staff members to hotel branches. Super admins have access to all hotels.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
            <p className="text-gray-600 mt-2">Loading staff...</p>
          </div>
        ) : staff.length === 0 ? (
          <div className="py-12 text-center">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Staff Members</h3>
            <p className="text-gray-600">No staff members found in the system.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary Stats */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{staff.length}</div>
                <div className="text-sm text-gray-600">Total Staff</div>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-green-600">
                  {staff.filter(s => s.hotelId).length}
                </div>
                <div className="text-sm text-gray-600">Assigned</div>
              </div>
              <div className="bg-orange-50 p-4 rounded-lg">
                <div className="text-2xl font-bold text-orange-600">
                  {staff.filter(s => !s.hotelId).length}
                </div>
                <div className="text-sm text-gray-600">Unassigned</div>
              </div>
            </div>

            {/* Staff Assignment Table */}
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Current Assignment</TableHead>
                    <TableHead>Assign To</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-sm">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium">{member.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Mail className="h-3 w-3" />
                          {member.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            member.role === 'super_admin'
                              ? 'bg-purple-100 text-purple-800 border-purple-200'
                              : member.role === 'manager'
                              ? 'bg-blue-100 text-blue-800 border-blue-200'
                              : member.role === 'reception'
                              ? 'bg-green-100 text-green-800 border-green-200'
                              : 'bg-gray-100 text-gray-800 border-gray-200'
                          }
                        >
                          {member.role === 'super_admin'
                            ? 'Super Admin'
                            : member.role === 'manager'
                            ? 'Manager'
                              : member.customRoleId
                            ? 'Custom Role'
                            : 'No Role'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {member.role === 'super_admin' ? (
                          <Badge variant="outline" className="bg-purple-50 text-purple-700">
                            All Hotels
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-gray-400" />
                            <span className="text-sm">
                              {getHotelName(member.hotelId)}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {member.role === 'super_admin' ? (
                          <span className="text-sm text-gray-500">N/A</span>
                        ) : (
                          <Select
                            value={member.hotelId || 'unassigned'}
                            onValueChange={(value) =>
                              handleAssignHotel(member.id, value === 'unassigned' ? null : value)
                            }
                            disabled={updating === member.id}
                          >
                            <SelectTrigger className="w-[200px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unassigned">Unassigned</SelectItem>
                              {hotels.map((hotel) => (
                                <SelectItem key={hotel.id} value={hotel.id}>
                                  {hotel.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {updating === member.id && (
                          <Loader2 className="h-4 w-4 animate-spin ml-2 inline-block" />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Grouped View by Hotel */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Staff by Hotel</h3>
              {Object.entries(staffByHotel).map(([hotelId, members]) => {
                const hotel = hotelId === 'unassigned' ? null : hotels.find(h => h.id === hotelId);
                return (
                  <div key={hotelId} className="border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Building2 className="h-5 w-5 text-gray-600" />
                      <h4 className="font-semibold">
                        {hotel ? hotel.name : 'Unassigned Staff'}
                      </h4>
                      <Badge variant="outline" className="ml-2">
                        {members.length} {members.length === 1 ? 'member' : 'members'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {members.map((member) => (
                        <div
                          key={member.id}
                          className="text-sm p-2 bg-gray-50 rounded flex items-center gap-2"
                        >
                          <div className="h-6 w-6 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white font-bold text-xs">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium">{member.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

