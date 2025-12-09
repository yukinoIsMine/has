'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { 
  LayoutDashboard, 
  Hotel as HotelIcon, 
  Calendar, 
  ShoppingCart, 
  FileText, 
  Users, 
  Settings,
  DollarSign,
  Package,
  ClipboardList,
  UserCircle
} from 'lucide-react';
import { UserRole } from '@/types';
import { ScrollArea } from '@/components/ui/scroll-area';

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[]; // Which roles can see this menu item
}

const navigationItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['super_admin', 'manager', 'reception', 'staff'],
  },
  {
    title: 'Rooms',
    href: '/dashboard/rooms',
    icon: HotelIcon,
    roles: ['super_admin', 'manager', 'reception'],
  },
  {
    title: 'Bookings',
    href: '/dashboard/bookings',
    icon: Calendar,
    roles: ['super_admin', 'manager', 'reception'],
  },
  {
    title: 'Guests',
    href: '/dashboard/guests',
    icon: UserCircle,
    roles: ['super_admin', 'manager', 'reception'],
  },
  {
    title: 'Point of Sale',
    href: '/dashboard/pos',
    icon: ShoppingCart,
    roles: ['super_admin', 'manager', 'reception', 'staff'],
  },
  {
    title: 'Inventory',
    href: '/dashboard/inventory',
    icon: Package,
    roles: ['super_admin', 'manager'],
  },
  {
    title: 'Orders',
    href: '/dashboard/orders',
    icon: ClipboardList,
    roles: ['super_admin', 'manager', 'reception', 'staff'],
  },
  {
    title: 'Expenses',
    href: '/dashboard/expenses',
    icon: DollarSign,
    roles: ['super_admin', 'manager'],
  },
  {
    title: 'Reports',
    href: '/dashboard/reports',
    icon: FileText,
    roles: ['super_admin', 'manager'],
  },
  {
    title: 'Staff',
    href: '/dashboard/staff',
    icon: Users,
    roles: ['super_admin', 'manager'],
  },
  {
    title: 'Settings',
    href: '/dashboard/settings',
    icon: Settings,
    roles: ['super_admin', 'manager'],
  },
];

interface SidebarProps {
  userRole: UserRole;
  hotelName?: string;
}

export function Sidebar({ userRole, hotelName }: SidebarProps) {
  const pathname = usePathname();

  // Filter navigation items based on user role
  const filteredNavItems = navigationItems.filter(item =>
    item.roles.includes(userRole)
  );

  return (
    <div className="flex h-full flex-col bg-gray-900 text-white">
      {/* Logo / Brand */}
      <div className="flex h-16 items-center border-b border-gray-800 px-6">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-xl">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
            <HotelIcon className="w-5 h-5 text-white" />
          </div>
          <span>HMS</span>
        </Link>
      </div>

      {/* Hotel Name */}
      {hotelName && (
        <div className="px-6 py-3 bg-gray-800/50 border-b border-gray-800">
          <p className="text-xs text-gray-400">Current Hotel</p>
          <p className="text-sm font-medium truncate">{hotelName}</p>
        </div>
      )}

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {filteredNavItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Footer - User Role Badge */}
      <div className="border-t border-gray-800 p-4">
        <div className="rounded-lg bg-gray-800 px-3 py-2">
          <p className="text-xs text-gray-400">Your Role</p>
          <p className="text-sm font-medium capitalize">
            {userRole.replace('_', ' ')}
          </p>
        </div>
      </div>
    </div>
  );
}
