'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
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
import { Badge } from '@/components/ui/badge';
import { useCustomRoles } from '@/hooks/useCustomRoles';
import { RoleManagementDialog } from './RoleManagementDialog';
import { CustomRole } from '@/types';
import { Edit, Trash2, Plus, Users } from 'lucide-react';
import { toast } from 'sonner';

export function RoleList() {
  const { roles, loading, deleteRole, getRoleUsage } = useCustomRoles();
  const [selectedRole, setSelectedRole] = useState<CustomRole | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState<CustomRole | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [roleUsage, setRoleUsage] = useState<Record<string, number>>({});

  // Load role usage counts
  useEffect(() => {
    const loadUsage = async () => {
      const usage: Record<string, number> = {};
      for (const role of roles) {
        usage[role.id] = await getRoleUsage(role.id);
      }
      setRoleUsage(usage);
    };
    if (roles.length > 0) {
      loadUsage();
    }
  }, [roles, getRoleUsage]);

  const handleEdit = (role: CustomRole) => {
    setSelectedRole(role);
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!roleToDelete) return;

    setDeleting(true);
    try {
      const success = await deleteRole(roleToDelete.id);
      if (success) {
        setRoleToDelete(null);
      }
    } catch (error) {
      console.error('Error deleting role:', error);
    } finally {
      setDeleting(false);
    }
  };

  const handleCreate = () => {
    setSelectedRole(null);
    setIsDialogOpen(true);
  };

  const countPermissions = (role: CustomRole): number => {
    let count = 0;
    const perms = role.permissions;

    if (perms.dashboard) count++;
    if (perms.staff) count++;
    if (perms.settings) count++;

    if (perms.rooms?.access) {
      count++;
      if (perms.rooms.roomService) count++;
    }

    if (perms.booking?.access) {
      count++;
      if (perms.booking.bookings) count++;
      if (perms.booking.events) count++;
    }

    if (perms.guests?.access) {
      count++;
      if (perms.guests.guests) count++;
      if (perms.guests.concierge) count++;
    }

    if (perms.pos?.access) {
      count++;
      if (perms.pos.pointOfSale) count++;
      if (perms.pos.orders) count++;
    }

    if (perms.inventory?.access) {
      count++;
      if (perms.inventory.inventory) count++;
      if (perms.inventory.procurement?.access) {
        count++;
        if (perms.inventory.procurement.stockAlerts) count++;
        if (perms.inventory.procurement.purchaseRequisitions) count++;
        if (perms.inventory.procurement.quotations) count++;
        if (perms.inventory.procurement.purchaseOrders) count++;
        if (perms.inventory.procurement.goodsReceipts) count++;
      }
    }

    if (perms.facilities?.access) {
      count++;
      if (perms.facilities.fitness) count++;
      if (perms.facilities.pool) count++;
      if (perms.facilities.restaurant) count++;
      if (perms.facilities.spa) count++;
      if (perms.facilities.laundry) count++;
      if (perms.facilities.parking) count++;
      if (perms.facilities.businessCenter) count++;
    }

    if (perms.finance?.access) {
      count++;
      if (perms.finance.expenses) count++;
      if (perms.finance.reports) count++;
    }

    return count;
  };

  if (loading) {
    return <div className="text-center py-8">Loading roles...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Custom Roles</h3>
        <Button onClick={handleCreate} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Create Role
        </Button>
      </div>

      {roles.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          No custom roles created yet. Create your first role to get started.
        </div>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role Name</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>Users</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map((role) => (
                <TableRow key={role.id}>
                  <TableCell className="font-medium">{role.name}</TableCell>
                  <TableCell className="text-gray-600">
                    {role.description || '-'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{countPermissions(role)} permissions</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4 text-gray-400" />
                      <span>{roleUsage[role.id] || 0}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(role)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRoleToDelete(role)}
                        disabled={roleUsage[role.id] > 0}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <RoleManagementDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        role={selectedRole}
        onSuccess={() => {
          setSelectedRole(null);
        }}
      />

      <AlertDialog open={!!roleToDelete} onOpenChange={(open) => !open && setRoleToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Role</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the role "{roleToDelete?.name}"? This action cannot be undone.
              {roleUsage[roleToDelete?.id || ''] > 0 && (
                <span className="block mt-2 text-red-600 font-medium">
                  This role is currently assigned to {roleUsage[roleToDelete?.id || '']} user(s).
                  You cannot delete it until all users are reassigned.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting || (roleToDelete ? roleUsage[roleToDelete.id] > 0 : false)}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
