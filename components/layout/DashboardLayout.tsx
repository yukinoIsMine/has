'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useAuth } from '@/contexts/AuthContext';
import { useHotelStore } from '@/stores/hotelStore';
import { useHotels } from '@/hooks/useHotels';
import { usePermissions } from '@/hooks/usePermissions';
import { Loader2 } from 'lucide-react';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { selectedHotel } = useHotelStore();
  const { hotels, fetchHotels } = useHotels();
  const { hasAssignedRole, loading: permissionsLoading } = usePermissions();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    } else if (!authLoading && user && !selectedHotel) {
      router.push('/select-hotel');
    } else if (!authLoading && !permissionsLoading && user && selectedHotel) {
      // Check if user has assigned role (super_admin always has access)
      if (user.role !== 'super_admin' && !hasAssignedRole()) {
        router.push('/pending-role');
      }
    }
  }, [user, authLoading, selectedHotel, router, hasAssignedRole, permissionsLoading]);

  useEffect(() => {
    if (user) {
      fetchHotels();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (authLoading || !user || !selectedHotel) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col">
        <Sidebar hotelName={selectedHotel.name} />
      </aside>

      {/* Mobile Sidebar (Sheet/Drawer) */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <Sidebar hotelName={selectedHotel.name} />
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <Header 
          onMenuClick={() => setIsMobileMenuOpen(true)} 
          hotels={hotels}
        />

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
