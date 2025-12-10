'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Plus, Loader2, LogOut, Hotel as HotelIcon, Users, Shield } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useHotels } from '@/hooks/useHotels';
import { useHotelStore } from '@/stores/hotelStore';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { toast } from 'sonner';
import { useForm } from 'react-hook-form';
import { Hotel } from '@/types';
import { StaffAssignmentDialog } from '@/components/staff/StaffAssignmentDialog';
import { EmailWhitelistDialog } from '@/components/auth/EmailWhitelistDialog';

interface HotelForm {
  name: string;
  address: string;
  phone: string;
  email: string;
  vat: number;
  serviceCharge: number;
}

export default function SelectHotelPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { hotels, loading: hotelsLoading, createHotel } = useHotels();
  const { setSelectedHotel } = useHotelStore();
  const { logout } = useFirebaseAuth();
  const { customRole } = usePermissions();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [isStaffAssignmentOpen, setIsStaffAssignmentOpen] = useState(false);
  const [isEmailWhitelistOpen, setIsEmailWhitelistOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<HotelForm>();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const handleSelectHotel = (hotel: Hotel) => {
    setSelectedHotel(hotel);
    toast.success(`Selected ${hotel.name}`);
    router.push('/dashboard');
  };

  const handleCreateHotel = async (data: HotelForm) => {
    setCreating(true);
    try {
      await createHotel({
        name: data.name,
        address: data.address,
        phone: data.phone,
        email: data.email,
        taxConfig: {
          vat: data.vat,
          serviceCharge: data.serviceCharge,
        },
      });
      toast.success('Hotel created successfully!');
      setIsDialogOpen(false);
      reset();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to create hotel';
      toast.error(errorMessage);
    } finally {
      setCreating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.push('/login');
    } catch {
      toast.error('Failed to logout');
    }
  };

  if (authLoading || hotelsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 flex items-center gap-3">
              <HotelIcon className="w-10 h-10 text-blue-600" />
              Select Hotel
            </h1>
            <p className="text-gray-600 mt-2">
              Welcome back, <span className="font-semibold">{user?.name}</span>!
              Choose a hotel to continue.
            </p>
          </div>
          <div className="flex gap-2">
            {user?.role === 'super_admin' && (
              <>
                <Button variant="outline" onClick={() => setIsEmailWhitelistOpen(true)}>
                  <Shield className="w-4 h-4 mr-2" />
                  Email Whitelist
                </Button>
                <Button variant="outline" onClick={() => setIsStaffAssignmentOpen(true)}>
                  <Users className="w-4 h-4 mr-2" />
                  Manage Staff Assignments
                </Button>
              </>
            )}
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>

        {/* User Info Card */}
        <Card className="mb-8 border-l-4 border-blue-600">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-white font-bold text-xl">
                  {user?.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-lg">{user?.name}</p>
                  <p className="text-sm text-gray-600">{user?.email}</p>
                </div>
              </div>
              <Badge variant="secondary" className="text-sm px-3 py-1">
                {user?.role === 'super_admin'
                  ? 'SUPER ADMIN'
                  : customRole?.name
                  ? customRole.name.toUpperCase()
                  : 'NO ROLE'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Info message for non-super-admin users */}
        {user?.role !== 'super_admin' && hotels.length > 0 && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-blue-800">
              <strong>Your assigned hotel:</strong> You have access to {hotels[0].name}.
              {user?.customRoleId ? ' Your role permissions determine what you can access.' : 
               ' Please contact your administrator to assign you a role.'}
            </p>
          </div>
        )}

        {/* Hotels Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Create New Hotel Button (Super Admin Only) */}
          {user?.role === 'super_admin' && (
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Card className="border-2 border-dashed border-gray-300 hover:border-blue-500 cursor-pointer transition-all hover:shadow-lg">
                  <CardContent className="flex flex-col items-center justify-center h-48">
                    <Plus className="w-12 h-12 text-gray-400 mb-2" />
                    <p className="text-gray-600 font-medium">Create New Hotel</p>
                  </CardContent>
                </Card>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <form onSubmit={handleSubmit(handleCreateHotel)}>
                  <DialogHeader>
                    <DialogTitle>Create New Hotel</DialogTitle>
                    <DialogDescription>
                      Add a new hotel branch to the system
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Hotel Name *</Label>
                      <Input
                        id="name"
                        placeholder="Grand Hotel"
                        {...register('name', { required: 'Name is required' })}
                      />
                      {errors.name && (
                        <p className="text-sm text-red-500">{errors.name.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="address">Address *</Label>
                      <Input
                        id="address"
                        placeholder="123 Main St, City"
                        {...register('address', { required: 'Address is required' })}
                      />
                      {errors.address && (
                        <p className="text-sm text-red-500">{errors.address.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone *</Label>
                      <Input
                        id="phone"
                        placeholder="+1234567890"
                        {...register('phone', { required: 'Phone is required' })}
                      />
                      {errors.phone && (
                        <p className="text-sm text-red-500">{errors.phone.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="contact@hotel.com"
                        {...register('email', { required: 'Email is required' })}
                      />
                      {errors.email && (
                        <p className="text-sm text-red-500">{errors.email.message}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="vat">VAT (%)</Label>
                        <Input
                          id="vat"
                          type="number"
                          step="0.01"
                          placeholder="13"
                          {...register('vat', { 
                            required: 'VAT is required',
                            valueAsNumber: true 
                          })}
                        />
                        {errors.vat && (
                          <p className="text-sm text-red-500">{errors.vat.message}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="serviceCharge">Service Charge (%)</Label>
                        <Input
                          id="serviceCharge"
                          type="number"
                          step="0.01"
                          placeholder="10"
                          {...register('serviceCharge', { 
                            required: 'Service charge is required',
                            valueAsNumber: true 
                          })}
                        />
                        {errors.serviceCharge && (
                          <p className="text-sm text-red-500">{errors.serviceCharge.message}</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsDialogOpen(false)}
                      disabled={creating}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={creating}>
                      {creating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        'Create Hotel'
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}

          {/* Hotel Cards */}
          {hotels.map((hotel) => (
            <Card
              key={hotel.id}
              className="cursor-pointer hover:shadow-xl transition-all border-2 hover:border-blue-500"
              onClick={() => handleSelectHotel(hotel)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
                      <Building2 className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">{hotel.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {hotel.address}
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Phone:</span>
                    <span className="font-medium">{hotel.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Email:</span>
                    <span className="font-medium">{hotel.email}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-gray-600">VAT:</span>
                    <Badge variant="outline">{hotel.taxConfig.vat}%</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Service Charge:</span>
                    <Badge variant="outline">{hotel.taxConfig.serviceCharge}%</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Empty State */}
        {hotels.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Building2 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {user?.role === 'super_admin' ? 'No Hotels Created' : 'No Hotel Access'}
              </h3>
              <p className="text-gray-600">
                {user?.role === 'super_admin' 
                  ? 'Create your first hotel to get started.' 
                  : 'You have not been assigned to a hotel. Please contact your administrator.'}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Staff Assignment Dialog */}
        {user?.role === 'super_admin' && (
          <>
            <EmailWhitelistDialog
              open={isEmailWhitelistOpen}
              onOpenChange={setIsEmailWhitelistOpen}
            />
            <StaffAssignmentDialog
              open={isStaffAssignmentOpen}
              onOpenChange={setIsStaffAssignmentOpen}
            />
          </>
        )}
      </div>
    </div>
  );
}
