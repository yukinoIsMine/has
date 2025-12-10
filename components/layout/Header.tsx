'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Menu, Bell, ChevronDown, LogOut, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useHotelStore } from '@/stores/hotelStore';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { toast } from 'sonner';
import { Hotel } from '@/types';

interface HeaderProps {
  onMenuClick: () => void;
  hotels?: Hotel[];
}

export function Header({ onMenuClick, hotels = [] }: HeaderProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { logout } = useFirebaseAuth();
  const { selectedHotel, setSelectedHotel } = useHotelStore();
  const { customRole } = usePermissions();
  const [isHotelMenuOpen, setIsHotelMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      router.push('/login');
    } catch {
      toast.error('Failed to logout');
    }
  };

  const handleHotelSwitch = (hotel: Hotel) => {
    setSelectedHotel(hotel);
    setIsHotelMenuOpen(false);
    toast.success(`Switched to ${hotel.name}`);
    router.refresh();
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-white shadow-sm">
      <div className="flex h-16 items-center justify-between px-4 md:px-6">
        {/* Left: Mobile Menu + Hotel Switcher */}
        <div className="flex items-center gap-4">
          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={onMenuClick}
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Hotel Switcher (only for super admin with multiple hotels) */}
          {user?.role === 'super_admin' && hotels.length > 1 && selectedHotel && (
            <DropdownMenu open={isHotelMenuOpen} onOpenChange={setIsHotelMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Building2 className="h-4 w-4" />
                  <span className="hidden md:inline">{selectedHotel.name}</span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>Switch Hotel</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {hotels.map((hotel) => (
                  <DropdownMenuItem
                    key={hotel.id}
                    onClick={() => handleHotelSwitch(hotel)}
                    className={selectedHotel.id === hotel.id ? 'bg-accent' : ''}
                  >
                    <Building2 className="mr-2 h-4 w-4" />
                    <div className="flex flex-col">
                      <span className="font-medium">{hotel.name}</span>
                      <span className="text-xs text-muted-foreground">{hotel.address}</span>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Right: Notifications + User Menu */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-600"></span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <div className="max-h-96 overflow-y-auto">
                <DropdownMenuItem className="flex-col items-start p-3">
                  <p className="font-medium text-sm">Welcome to HMS! 🎉</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Your hotel management system is fully operational
                  </p>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="flex-col items-start p-3">
                  <p className="font-medium text-sm">System Update</p>
                  <p className="text-xs text-gray-500 mt-1">
                    All features are now active. Start by adding rooms and bookings.
                  </p>
                </DropdownMenuItem>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-gradient-to-br from-blue-600 to-purple-600 text-white text-xs">
                    {user ? getInitials(user.name) : 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden flex-col items-start md:flex">
                  <span className="text-sm font-medium">{user?.name}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {user?.role === 'super_admin'
                      ? 'Super Admin'
                      : customRole?.name
                      ? customRole.name
                      : 'No Role'}
                  </span>
                </div>
                <ChevronDown className="h-4 w-4 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{user?.name}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                  <Badge variant="secondary" className="w-fit mt-1">
                    {user?.role === 'super_admin'
                      ? 'Super Admin'
                      : customRole?.name
                      ? customRole.name
                      : 'No Role'}
                  </Badge>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push('/dashboard/settings')}>
                <Building2 className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
