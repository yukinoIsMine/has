'use client';

import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Settings as SettingsIcon,
  Building2,
  User,
  Shield,
  Save,
  Loader2
} from 'lucide-react';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';
import { RoleList } from '@/components/rbac/RoleList';
import { usePermissions } from '@/hooks/usePermissions';

export default function SettingsPage() {
  const { selectedHotel, setSelectedHotel } = useHotelStore();
  const { user } = useAuthStore();
  const { hasPermission, customRole } = usePermissions();
  const [loading, setLoading] = useState(false);
  const isSuperAdmin = user?.role === 'super_admin';

  // Hotel Settings
  const [hotelName, setHotelName] = useState('');
  const [hotelAddress, setHotelAddress] = useState('');
  const [hotelPhone, setHotelPhone] = useState('');
  const [hotelEmail, setHotelEmail] = useState('');
  const [hotelDescription, setHotelDescription] = useState('');

  // User Settings
  const [userName, setUserName] = useState('');

  useEffect(() => {
    if (selectedHotel) {
      setHotelName(selectedHotel.name);
      setHotelAddress(selectedHotel.address);
      setHotelPhone(selectedHotel.phone || '');
      setHotelEmail(selectedHotel.email || '');
      setHotelDescription(selectedHotel.description || '');
    }
  }, [selectedHotel]);

  useEffect(() => {
    if (user) {
      setUserName(user.name);
    }
  }, [user]);

  const handleSaveHotelSettings = async () => {
    if (!selectedHotel || !user) return;

    if (user.role !== 'super_admin' && user.role !== 'manager') {
      toast.error('You do not have permission to update hotel settings');
      return;
    }

    setLoading(true);
    try {
      await updateDoc(doc(db, 'hotels', selectedHotel.id), {
        name: hotelName,
        address: hotelAddress,
        phone: hotelPhone,
        email: hotelEmail,
        description: hotelDescription,
      });
      
      // Update the selectedHotel in the store with the new values
      setSelectedHotel({
        ...selectedHotel,
        name: hotelName,
        address: hotelAddress,
        phone: hotelPhone,
        email: hotelEmail,
        description: hotelDescription,
      });
      
      toast.success('Hotel settings updated successfully');
    } catch (error) {
      console.error('Error updating hotel:', error);
      toast.error('Failed to update hotel settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveUserSettings = async () => {
    if (!user) return;

    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: userName,
      });
      toast.success('User settings updated successfully');
    } catch (error) {
      console.error('Error updating user:', error);
      toast.error('Failed to update user settings');
    } finally {
      setLoading(false);
    }
  };

  const canEditHotel = user?.role === 'super_admin' || (user?.customRoleId && hasPermission('settings'));

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
            <SettingsIcon className="h-8 w-8" />
            Settings
          </h1>
          <p className="text-gray-600 mt-1">Manage your hotel and account settings</p>
        </div>

        {/* User Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              User Profile
            </CardTitle>
            <CardDescription>Update your personal information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="userName">Name</Label>
                <Input
                  id="userName"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="userEmail">Email (Cannot be changed)</Label>
                <Input
                  id="userEmail"
                  value={user?.email || ''}
                  disabled
                  className="bg-gray-100"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Role</Label>
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-purple-600" />
                <span className="font-medium">
                  {user?.role === 'super_admin'
                    ? 'Super Admin'
                    : customRole?.name
                    ? customRole.name
                    : 'No Role Assigned'}
                </span>
              </div>
            </div>

            <Separator />

            <div className="flex justify-end">
              <Button onClick={handleSaveUserSettings} disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Save className="h-4 w-4 mr-2" />
                Save Profile
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Hotel Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Hotel Information
            </CardTitle>
            <CardDescription>
              {canEditHotel 
                ? 'Manage your hotel details and contact information'
                : 'View hotel information (only managers can edit)'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hotelName">Hotel Name *</Label>
                <Input
                  id="hotelName"
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                  disabled={loading || !canEditHotel}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="hotelPhone">Phone Number</Label>
                <Input
                  id="hotelPhone"
                  value={hotelPhone}
                  onChange={(e) => setHotelPhone(e.target.value)}
                  disabled={loading || !canEditHotel}
                  placeholder="+1 (555) 123-4567"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hotelEmail">Email Address</Label>
              <Input
                id="hotelEmail"
                type="email"
                value={hotelEmail}
                onChange={(e) => setHotelEmail(e.target.value)}
                disabled={loading || !canEditHotel}
                placeholder="contact@hotel.com"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="hotelAddress">Address *</Label>
              <Textarea
                id="hotelAddress"
                value={hotelAddress}
                onChange={(e) => setHotelAddress(e.target.value)}
                disabled={loading || !canEditHotel}
                rows={3}
                placeholder="123 Main Street, City, Country"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="hotelDescription">Description</Label>
              <Textarea
                id="hotelDescription"
                value={hotelDescription}
                onChange={(e) => setHotelDescription(e.target.value)}
                disabled={loading || !canEditHotel}
                rows={4}
                placeholder="Brief description of your hotel..."
              />
            </div>

            <Separator />

            {canEditHotel ? (
              <div className="flex justify-end">
                <Button onClick={handleSaveHotelSettings} disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <Save className="h-4 w-4 mr-2" />
                  Save Hotel Settings
                </Button>
              </div>
            ) : (
              <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
                Only managers and super admins can edit hotel settings
              </div>
            )}
          </CardContent>
        </Card>

        {/* Role Management - Super Admin Only */}
        {isSuperAdmin && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Role Management
              </CardTitle>
              <CardDescription>
                Create and manage custom roles with granular permissions for your hotel staff
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RoleList />
            </CardContent>
          </Card>
        )}

        {/* System Information */}
        <Card>
          <CardHeader>
            <CardTitle>System Information</CardTitle>
            <CardDescription>Application details and version</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Version</span>
              <span className="font-medium">1.0.0</span>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Last Updated</span>
              <span className="font-medium">December 2025</span>
            </div>
            <Separator />
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Database</span>
              <span className="font-medium">Firebase Firestore</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
