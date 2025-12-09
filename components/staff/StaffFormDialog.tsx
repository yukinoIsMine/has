'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'manager' | 'reception' | 'staff';
  hotelId?: string;
}

const staffSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  role: z.enum(['super_admin', 'manager', 'reception', 'staff']),
  hotelId: z.string().optional(),
});

type StaffFormData = z.infer<typeof staffSchema>;

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff?: StaffMember | null;
}

export function StaffFormDialog({ open, onOpenChange, staff }: StaffFormDialogProps) {
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<StaffFormData>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: '',
      email: '',
      role: 'staff',
      hotelId: selectedHotel?.id || '',
    },
  });

  const role = watch('role');

  useEffect(() => {
    if (staff) {
      setValue('name', staff.name);
      setValue('email', staff.email);
      setValue('role', staff.role);
      setValue('hotelId', staff.hotelId || '');
    } else {
      reset({
        name: '',
        email: '',
        role: 'staff',
        hotelId: selectedHotel?.id || '',
      });
    }
  }, [staff, setValue, reset, selectedHotel]);

  const onSubmit = async (data: StaffFormData) => {
    if (!staff) {
      toast.error('Can only edit existing staff. Use registration to add new staff.');
      return;
    }

    setLoading(true);
    try {
      const updateData: Record<string, unknown> = {
        name: data.name,
        role: data.role,
      };

      // Only add hotelId if not super_admin
      if (data.role !== 'super_admin') {
        updateData.hotelId = data.hotelId || selectedHotel?.id;
      } else {
        updateData.hotelId = null;
      }

      await updateDoc(doc(db, 'users', staff.id), updateData);
      toast.success('Staff member updated successfully');
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error('Error updating staff:', error);
      toast.error('Failed to update staff member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{staff ? 'Edit Staff Member' : 'Staff Information'}</DialogTitle>
          <DialogDescription>
            {staff 
              ? 'Update staff member information and role'
              : 'New staff must register through the registration page'}
          </DialogDescription>
        </DialogHeader>

        {!staff ? (
          <div className="py-4 text-center">
            <p className="text-sm text-gray-600">
              To add new staff members, they need to:
            </p>
            <ol className="text-sm text-gray-600 mt-2 space-y-1 list-decimal list-inside">
              <li>Go to the registration page</li>
              <li>Create an account with their email</li>
              <li>You can then assign them a role and hotel here</li>
            </ol>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                {...register('name')}
                disabled={loading}
              />
              {errors.name && (
                <p className="text-sm text-red-500">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email (Cannot be changed)</Label>
              <Input
                id="email"
                value={staff.email}
                disabled
                className="bg-gray-100"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">Role *</Label>
              <Select 
                value={role} 
                onValueChange={(value) => setValue('role', value as StaffFormData['role'])}
                disabled={loading || user?.role !== 'super_admin'}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {user?.role === 'super_admin' && (
                    <SelectItem value="super_admin">Super Admin (All Hotels)</SelectItem>
                  )}
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="reception">Reception</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </Select>
              {errors.role && (
                <p className="text-sm text-red-500">{errors.role.message}</p>
              )}
              {user?.role !== 'super_admin' && (
                <p className="text-xs text-gray-500">Only Super Admins can change roles</p>
              )}
            </div>

            {role !== 'super_admin' && (
              <div className="bg-blue-50 p-3 rounded-lg text-sm">
                <p className="text-blue-800">
                  This staff member will be assigned to: <strong>{selectedHotel?.name}</strong>
                </p>
              </div>
            )}

            {role === 'super_admin' && (
              <div className="bg-purple-50 p-3 rounded-lg text-sm">
                <p className="text-purple-800">
                  Super Admins have access to <strong>all hotels</strong> in the system.
                </p>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Update Staff Member
              </Button>
            </DialogFooter>
          </form>
        )}

        {!staff && (
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
