import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePermissions } from './usePermissions';
import { useAuthStore } from '@/stores/authStore';

export function useRequirePermission(module: string, submodule?: string) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { hasPermission, hasAssignedRole, loading } = usePermissions();

  useEffect(() => {
    if (loading) return;

    // Super Admin always has access
    if (user?.role === 'super_admin') return;

    // Check if user has assigned role
    if (!hasAssignedRole()) {
      router.push('/pending-role');
      return;
    }

    // Check permission
    const hasAccess = submodule
      ? hasPermission(module as keyof RolePermissions, submodule)
      : hasPermission(module as keyof RolePermissions);

    if (!hasAccess) {
      router.push('/dashboard/access-denied');
    }
  }, [loading, hasAssignedRole, hasPermission, module, submodule, router, user]);
}

export function useRequireRoleAssignment() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { hasAssignedRole, loading } = usePermissions();

  useEffect(() => {
    if (loading) return;

    // Super Admin always has access
    if (user?.role === 'super_admin') return;

    // Check if user has assigned role
    if (!hasAssignedRole()) {
      router.push('/pending-role');
    }
  }, [loading, hasAssignedRole, router, user]);
}
