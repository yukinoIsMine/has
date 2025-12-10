'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCustomRoles } from '@/hooks/useCustomRoles';
import { useAuthStore } from '@/stores/authStore';
import { PermissionTree } from './PermissionTree';
import { RolePermissions, CustomRole } from '@/types';
import { Loader2 } from 'lucide-react';

interface RoleManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role?: CustomRole | null;
  onSuccess?: () => void;
}

const defaultPermissions: RolePermissions = {
  dashboard: false,
  rooms: { access: false, roomService: false },
  booking: { access: false, bookings: false, events: false },
  guests: { access: false, guests: false, concierge: false },
  pos: { access: false, pointOfSale: false, orders: false },
  inventory: {
    access: false,
    inventory: false,
    procurement: {
      access: false,
      stockAlerts: false,
      purchaseRequisitions: false,
      quotations: false,
      purchaseOrders: false,
      goodsReceipts: false,
    },
  },
  facilities: {
    access: false,
    fitness: false,
    pool: false,
    restaurant: false,
    spa: false,
    laundry: false,
    parking: false,
    businessCenter: false,
  },
  finance: { access: false, expenses: false, reports: false },
  staff: false,
  settings: false,
};

export function RoleManagementDialog({
  open,
  onOpenChange,
  role,
  onSuccess,
}: RoleManagementDialogProps) {
  const { user } = useAuthStore();
  const { createRole, updateRole, loading } = useCustomRoles();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<RolePermissions>(defaultPermissions);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (role) {
        // Editing existing role
        setName(role.name);
        setDescription(role.description || '');
        setPermissions(role.permissions);
      } else {
        // Creating new role
        setName('');
        setDescription('');
        setPermissions(defaultPermissions);
      }
    }
  }, [open, role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      return;
    }

    if (!user) {
      return;
    }

    setSaving(true);
    try {
      if (role) {
        // Update existing role
        const success = await updateRole(role.id, name.trim(), description.trim() || undefined, permissions);
        if (success) {
          onOpenChange(false);
          onSuccess?.();
        }
      } else {
        // Create new role
        const roleId = await createRole(name.trim(), description.trim() || undefined, permissions, user.uid);
        if (roleId) {
          onOpenChange(false);
          onSuccess?.();
        }
      }
    } catch (error) {
      console.error('Error saving role:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{role ? 'Edit Role' : 'Create Custom Role'}</DialogTitle>
          <DialogDescription>
            {role
              ? 'Update the role name, description, and permissions.'
              : 'Create a new custom role with specific module and submodule permissions.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">Role Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Front Desk Manager, Housekeeping Supervisor"
              required
              disabled={saving}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description of this role's responsibilities"
              rows={3}
              disabled={saving}
            />
          </div>

          <div className="space-y-2">
            <Label>Permissions *</Label>
            <div className="border rounded-lg p-4 max-h-[500px] overflow-y-auto">
              <PermissionTree permissions={permissions} onChange={setPermissions} />
            </div>
            <p className="text-sm text-gray-500">
              Select the modules and submodules this role can access. At least one permission must be granted.
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {role ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                role ? 'Update Role' : 'Create Role'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
