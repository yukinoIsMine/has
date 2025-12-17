import { useState, useEffect } from 'react';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { CustomRole, RolePermissions } from '@/types';
import { toast } from 'sonner';

export const useCustomRoles = () => {
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch all custom roles
  const fetchRoles = async () => {
    setLoading(true);
    setError(null);
    try {
      const rolesRef = collection(db, 'roles');
      const snapshot = await getDocs(rolesRef);
      const rolesData: CustomRole[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      })) as CustomRole[];
      setRoles(rolesData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch roles';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Subscribe to real-time updates
  useEffect(() => {
    let isMounted = true;
    const rolesRef = collection(db, 'roles');
    
    const unsubscribe = onSnapshot(
      rolesRef,
      (snapshot) => {
        if (!isMounted) return;
        
        try {
          const rolesData: CustomRole[] = snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              name: data.name || '',
              description: data.description || undefined,
              permissions: data.permissions || {},
              createdBy: data.createdBy || '',
              createdAt: data.createdAt?.toDate() || new Date(),
              updatedAt: data.updatedAt?.toDate() || new Date(),
            } as CustomRole;
          });
          
          if (isMounted) {
            setRoles(rolesData);
            setLoading(false);
          }
        } catch (err) {
          console.error('Error processing roles snapshot:', err);
          if (isMounted) {
            setError('Failed to process roles data');
            setLoading(false);
          }
        }
      },
      (err) => {
        console.error('Error listening to roles:', err);
        if (isMounted) {
          setError('Failed to listen to roles');
          setLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Get a single role by ID
  const getRole = async (roleId: string): Promise<CustomRole | null> => {
    try {
      const roleRef = doc(db, 'roles', roleId);
      const roleSnap = await getDoc(roleRef);
      if (roleSnap.exists()) {
        return {
          id: roleSnap.id,
          ...roleSnap.data(),
          createdAt: roleSnap.data().createdAt?.toDate() || new Date(),
          updatedAt: roleSnap.data().updatedAt?.toDate() || new Date(),
        } as CustomRole;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get role';
      setError(errorMessage);
      toast.error(errorMessage);
      return null;
    }
  };

  // Get role permissions
  const getRolePermissions = async (roleId: string): Promise<RolePermissions | null> => {
    const role = await getRole(roleId);
    return role?.permissions || null;
  };

  // Create a new custom role
  const createRole = async (
    name: string,
    description: string | undefined,
    permissions: RolePermissions,
    createdBy: string
  ): Promise<string | null> => {
    setError(null);
    try {
      // Validate that at least one permission is granted
      const hasAnyPermission = 
        permissions.dashboard ||
        permissions.rooms?.access ||
        permissions.booking?.access ||
        permissions.guests?.access ||
        permissions.pos?.access ||
        permissions.inventory?.access ||
        permissions.facilities?.access ||
        permissions.finance?.access ||
        permissions.staff ||
        permissions.settings;

      if (!hasAnyPermission) {
        throw new Error('At least one permission must be granted');
      }

      // Ensure permissions object is properly structured (remove any undefined values)
      const cleanPermissions: RolePermissions = {
        dashboard: permissions.dashboard || false,
        rooms: {
          access: permissions.rooms?.access || false,
          roomService: permissions.rooms?.roomService || false,
        },
        booking: {
          access: permissions.booking?.access || false,
          bookings: permissions.booking?.bookings || false,
          events: permissions.booking?.events || false,
        },
        guests: {
          access: permissions.guests?.access || false,
          guests: permissions.guests?.guests || false,
          concierge: permissions.guests?.concierge || false,
        },
        pos: {
          access: permissions.pos?.access || false,
          pointOfSale: permissions.pos?.pointOfSale || false,
          orders: permissions.pos?.orders || false,
        },
        inventory: {
          access: permissions.inventory?.access || false,
          inventory: permissions.inventory?.inventory || false,
          procurement: {
            access: permissions.inventory?.procurement?.access || false,
            stockAlerts: permissions.inventory?.procurement?.stockAlerts || false,
            purchaseRequisitions: permissions.inventory?.procurement?.purchaseRequisitions || false,
            quotations: permissions.inventory?.procurement?.quotations || false,
            purchaseOrders: permissions.inventory?.procurement?.purchaseOrders || false,
            goodsReceipts: permissions.inventory?.procurement?.goodsReceipts || false,
          },
        },
        facilities: {
          access: permissions.facilities?.access || false,
          fitness: permissions.facilities?.fitness || false,
          pool: permissions.facilities?.pool || false,
          restaurant: permissions.facilities?.restaurant || false,
          spa: permissions.facilities?.spa || false,
          laundry: permissions.facilities?.laundry || false,
          parking: permissions.facilities?.parking || false,
        },
        finance: {
          access: permissions.finance?.access || false,
          expenses: permissions.finance?.expenses || false,
          reports: permissions.finance?.reports || false,
          unexpectedIncome: permissions.finance?.unexpectedIncome || false,
        },
        staff: permissions.staff || false,
        settings: permissions.settings || false,
      };

      const rolesRef = collection(db, 'roles');
      const newRole = {
        name: name.trim(),
        description: description?.trim() || null,
        permissions: cleanPermissions,
        createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const docRef = await addDoc(rolesRef, newRole);
      toast.success('Role created successfully');
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create role';
      setError(errorMessage);
      toast.error(errorMessage);
      console.error('Error creating role:', err);
      return null;
    }
  };

  // Update an existing role
  const updateRole = async (
    roleId: string,
    name: string,
    description: string | undefined,
    permissions: RolePermissions
  ): Promise<boolean> => {
    setError(null);
    try {
      // Validate that at least one permission is granted
      const hasAnyPermission = 
        permissions.dashboard ||
        permissions.rooms?.access ||
        permissions.booking?.access ||
        permissions.guests?.access ||
        permissions.pos?.access ||
        permissions.inventory?.access ||
        permissions.facilities?.access ||
        permissions.finance?.access ||
        permissions.staff ||
        permissions.settings;

      if (!hasAnyPermission) {
        throw new Error('At least one permission must be granted');
      }

      // Ensure permissions object is properly structured (remove any undefined values)
      const cleanPermissions: RolePermissions = {
        dashboard: permissions.dashboard || false,
        rooms: {
          access: permissions.rooms?.access || false,
          roomService: permissions.rooms?.roomService || false,
        },
        booking: {
          access: permissions.booking?.access || false,
          bookings: permissions.booking?.bookings || false,
          events: permissions.booking?.events || false,
        },
        guests: {
          access: permissions.guests?.access || false,
          guests: permissions.guests?.guests || false,
          concierge: permissions.guests?.concierge || false,
        },
        pos: {
          access: permissions.pos?.access || false,
          pointOfSale: permissions.pos?.pointOfSale || false,
          orders: permissions.pos?.orders || false,
        },
        inventory: {
          access: permissions.inventory?.access || false,
          inventory: permissions.inventory?.inventory || false,
          procurement: {
            access: permissions.inventory?.procurement?.access || false,
            stockAlerts: permissions.inventory?.procurement?.stockAlerts || false,
            purchaseRequisitions: permissions.inventory?.procurement?.purchaseRequisitions || false,
            quotations: permissions.inventory?.procurement?.quotations || false,
            purchaseOrders: permissions.inventory?.procurement?.purchaseOrders || false,
            goodsReceipts: permissions.inventory?.procurement?.goodsReceipts || false,
          },
        },
        facilities: {
          access: permissions.facilities?.access || false,
          fitness: permissions.facilities?.fitness || false,
          pool: permissions.facilities?.pool || false,
          restaurant: permissions.facilities?.restaurant || false,
          spa: permissions.facilities?.spa || false,
          laundry: permissions.facilities?.laundry || false,
          parking: permissions.facilities?.parking || false,
        },
        finance: {
          access: permissions.finance?.access || false,
          expenses: permissions.finance?.expenses || false,
          reports: permissions.finance?.reports || false,
          unexpectedIncome: permissions.finance?.unexpectedIncome || false,
        },
        staff: permissions.staff || false,
        settings: permissions.settings || false,
      };

      const roleRef = doc(db, 'roles', roleId);
      await updateDoc(roleRef, {
        name: name.trim(),
        description: description?.trim() || null,
        permissions: cleanPermissions,
        updatedAt: serverTimestamp(),
      });

      toast.success('Role updated successfully');
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update role';
      setError(errorMessage);
      toast.error(errorMessage);
      console.error('Error updating role:', err);
      return false;
    }
  };

  // Delete a role (only if not in use)
  const deleteRole = async (roleId: string): Promise<boolean> => {
    setError(null);
    try {
      // Check if role is in use
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('customRoleId', '==', roleId));
      const snapshot = await getDocs(q);

      if (!snapshot.empty) {
        throw new Error('Cannot delete role: It is currently assigned to one or more users');
      }

      const roleRef = doc(db, 'roles', roleId);
      await deleteDoc(roleRef);
      toast.success('Role deleted successfully');
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete role';
      setError(errorMessage);
      toast.error(errorMessage);
      return false;
    }
  };

  // Get users using a specific role
  const getRoleUsage = async (roleId: string): Promise<number> => {
    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, where('customRoleId', '==', roleId));
      const snapshot = await getDocs(q);
      return snapshot.size;
    } catch (err) {
      console.error('Error getting role usage:', err);
      return 0;
    }
  };

  return {
    roles,
    loading,
    error,
    fetchRoles,
    getRole,
    getRolePermissions,
    createRole,
    updateRole,
    deleteRole,
    getRoleUsage,
  };
};
