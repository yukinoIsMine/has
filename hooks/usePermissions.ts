import { useState, useEffect, useMemo, useCallback } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/authStore';
import { RolePermissions, CustomRole } from '@/types';

export const usePermissions = () => {
  const { user } = useAuthStore();
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);
  const [loading, setLoading] = useState(true);
  const [customRole, setCustomRole] = useState<CustomRole | null>(null);

  // Load user permissions
  useEffect(() => {
    const loadPermissions = async () => {
      if (!user) {
        setPermissions(null);
        setLoading(false);
        return;
      }

      // Super Admin has all permissions
      if (user.role === 'super_admin') {
        const allPermissions: RolePermissions = {
          dashboard: true,
          rooms: { access: true, roomService: true },
          booking: { access: true, bookings: true, events: true },
          guests: { access: true, guests: true, concierge: true },
          pos: { access: true, pointOfSale: true, orders: true },
          inventory: {
            access: true,
            inventory: true,
            procurement: {
              access: true,
              stockAlerts: true,
              purchaseRequisitions: true,
              quotations: true,
              purchaseOrders: true,
              goodsReceipts: true,
            },
          },
          facilities: {
            access: true,
            fitness: true,
            pool: true,
            restaurant: true,
            spa: true,
            laundry: true,
            parking: true,
          },
          finance: { access: true, expenses: true, reports: true, unexpectedIncome: true },
          staff: true,
          settings: true,
        };
        setPermissions(allPermissions);
        setLoading(false);
        return;
      }

      // Load custom role permissions
      if (user.customRoleId) {
        try {
          const roleRef = doc(db, 'roles', user.customRoleId);
          const roleSnap = await getDoc(roleRef);
          if (roleSnap.exists()) {
            const roleData = {
              id: roleSnap.id,
              ...roleSnap.data(),
              createdAt: roleSnap.data().createdAt?.toDate() || new Date(),
              updatedAt: roleSnap.data().updatedAt?.toDate() || new Date(),
            } as CustomRole;
            setCustomRole(roleData);
            setPermissions(roleData.permissions);
          } else {
            console.warn('Role document not found for customRoleId:', user.customRoleId);
            setPermissions(null);
          }
        } catch (error) {
          console.error('Error loading role permissions:', error);
          // Log more details about the error
          if (error instanceof Error) {
            console.error('Error code:', (error as Error & { code?: string }).code);
            console.error('Error message:', error.message);
          }
          setPermissions(null);
        }
      } else {
        // User has no role assigned
        setPermissions(null);
      }
      setLoading(false);
    };

    loadPermissions();
  }, [user]);

  // Check if user has a specific permission
  const hasPermission = useCallback((
    module: keyof RolePermissions,
    submodule?: string
  ): boolean => {
    if (!permissions) return false;

    // Super Admin always has all permissions (handled in useEffect)
    if (user?.role === 'super_admin') return true;

    const modulePermission = permissions[module];

    if (typeof modulePermission === 'boolean') {
      return modulePermission;
    }

    if (typeof modulePermission === 'object') {
      if (!submodule) {
        // Check if module has access property
        return (modulePermission as Record<string, unknown>).access === true;
      }

      // Check nested submodule
      if (submodule.includes('.')) {
        // Handle nested paths like "procurement.stockAlerts"
        const parts = submodule.split('.');
        let current: unknown = modulePermission;
        for (const part of parts) {
          if (current && typeof current === 'object') {
            current = current[part];
          } else {
            return false;
          }
        }
        return current === true;
      }

      return (modulePermission as Record<string, unknown>)[submodule] === true;
    }

    return false;
  }, [permissions, user?.role]);

  // Check if user can access a module
  const canAccessModule = useCallback((module: keyof RolePermissions): boolean => {
    return hasPermission(module);
  }, [hasPermission]);

  // Get list of accessible modules
  const getAccessibleModules = useMemo(() => {
    if (!permissions) return [];

    const modules: string[] = [];
    if (permissions.dashboard) modules.push('dashboard');
    if (permissions.rooms?.access) modules.push('rooms');
    if (permissions.booking?.access) modules.push('booking');
    if (permissions.guests?.access) modules.push('guests');
    if (permissions.pos?.access) modules.push('pos');
    if (permissions.inventory?.access) modules.push('inventory');
    if (permissions.facilities?.access) modules.push('facilities');
    if (permissions.finance?.access) modules.push('finance');
    if (permissions.staff) modules.push('staff');
    if (permissions.settings) modules.push('settings');

    return modules;
  }, [permissions]);

  // Check if user has assigned role
  const hasAssignedRole = useCallback((): boolean => {
    return user?.role === 'super_admin' || (user?.customRoleId != null && user.customRoleId !== '');
  }, [user]);

  return {
    permissions,
    customRole,
    loading,
    hasPermission,
    canAccessModule,
    getAccessibleModules,
    hasAssignedRole,
  };
};
