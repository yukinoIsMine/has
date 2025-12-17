// Mock for usePermissions hook
import { RolePermissions, CustomRole } from '@/types';

export const usePermissions = jest.fn(() => ({
  hasPermission: jest.fn(() => true),
  hasAssignedRole: jest.fn(() => true),
  customRole: null as CustomRole | null,
  loading: false,
  permissions: null as RolePermissions | null,
}));

