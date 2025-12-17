'use client';

import { useState, useEffect } from 'react';

// queueMicrotask is a global function, no import needed
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useCustomRoles } from '@/hooks/useCustomRoles';
import { AlertCircle } from 'lucide-react';

interface UserRoleAssignmentProps {
  value: string | null | undefined;
  onChange: (roleId: string | null) => void;
  required?: boolean;
  disabled?: boolean;
}

export function UserRoleAssignment({
  value,
  onChange,
  required = false,
  disabled = false,
}: UserRoleAssignmentProps) {
  const { roles, loading } = useCustomRoles();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(value || null);

  useEffect(() => {
    // Sync local state with prop value
    if (value !== selectedRoleId) {
      queueMicrotask(() => setSelectedRoleId(value || null));
    }
  }, [value, selectedRoleId]);

  const handleChange = (roleId: string) => {
    // Handle special "none" value for unassigned
    if (roleId === '__none__') {
      setSelectedRoleId(null);
      onChange(null);
    } else {
      setSelectedRoleId(roleId);
      onChange(roleId);
    }
  };

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  if (loading) {
    return (
      <div className="space-y-2">
        <Label>Role {required && '*'}</Label>
        <div className="text-sm text-gray-500">Loading roles...</div>
      </div>
    );
  }

  if (roles.length === 0) {
    return (
      <div className="space-y-2">
        <Label>Role {required && '*'}</Label>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            No custom roles available. Please create a role first in Settings.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="role-select">
        Role {required && '*'}
      </Label>
      <Select
        value={selectedRoleId || '__none__'}
        onValueChange={handleChange}
        disabled={disabled}
        required={required}
      >
        <SelectTrigger id="role-select">
          <SelectValue placeholder="Select a role" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">No Role Assigned</SelectItem>
          {roles.map((role) => (
            <SelectItem key={role.id} value={role.id}>
              {role.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedRole && (
        <div className="mt-2">
          <Badge variant="secondary">{selectedRole.name}</Badge>
          {selectedRole.description && (
            <p className="text-sm text-gray-500 mt-1">{selectedRole.description}</p>
          )}
        </div>
      )}
      {required && !selectedRoleId && (
        <p className="text-sm text-red-500">A role must be assigned</p>
      )}
    </div>
  );
}
