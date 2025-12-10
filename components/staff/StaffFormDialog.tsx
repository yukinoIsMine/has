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
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { UserRoleAssignment } from '@/components/rbac/UserRoleAssignment';
import { useCustomRoles } from '@/hooks/useCustomRoles';

interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | null;
  customRoleId?: string | null;
  hotelId?: string;
}

const staffSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email is required'),
  customRoleId: z.string().nullable(),
});

type StaffFormData = z.infer<typeof staffSchema>;

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff?: StaffMember | null;
}

export function StaffFormDialog({ open, onOpenChange, staff }: StaffFormDialogProps) {
  const { user } = useAuthStore();
  const { roles } = useCustomRoles();
  const [loading, setLoading] = useState(false);
  const [customRoleId, setCustomRoleId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<StaffFormData>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: '',
      email: '',
      customRoleId: null,
    },
  });

  useEffect(() => {
    if (staff) {
      setValue('name', staff.name);
      setValue('email', staff.email);
      setCustomRoleId(staff.customRoleId || null);
      setValue('customRoleId', staff.customRoleId || null);
    } else {
      reset({
        name: '',
        email: '',
        customRoleId: null,
      });
      setCustomRoleId(null);
    }
  }, [staff, setValue, reset]);

  const onSubmit = async (data: StaffFormData) => {
    if (!staff) {
      toast.error('Can only edit existing staff. Use registration to add new staff.');
      return;
    }

    // Only Super Admin can assign roles
    if (user?.role !== 'super_admin' && !user?.customRoleId) {
      toast.error('Only Super Admin can assign roles');
      return;
    }

    setLoading(true);
    try {
      const updateData: Record<string, unknown> = {
        name: data.name,
        customRoleId: customRoleId || null,
        updatedAt: serverTimestamp(),
      };

      // If assigning a role, ensure role field is null (not super_admin)
      if (customRoleId) {
        updateData.role = null;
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
              ? 'Update staff member information and role. Hotel assignment is managed from the hotel selection page.'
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
              <li>You can then assign them a role here and assign them to a hotel from the hotel selection page</li>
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

            {staff.role === 'super_admin' ? (
              <div className="space-y-2">
                <Label>Role</Label>
                <div className="p-3 bg-purple-50 border border-purple-200 rounded-md">
                  <p className="text-sm font-medium text-purple-900">Super Admin</p>
                  <p className="text-xs text-purple-700 mt-1">This user has full system access</p>
                </div>
              </div>
            ) : (
              <UserRoleAssignment
                value={customRoleId}
                onChange={(roleId) => {
                  setCustomRoleId(roleId);
                  setValue('customRoleId', roleId);
                }}
                required={false}
                disabled={loading || user?.role !== 'super_admin'}
              />
            )}
            {user?.role !== 'super_admin' && staff.role !== 'super_admin' && (
              <p className="text-xs text-gray-500">Only Super Admins can assign roles</p>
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
