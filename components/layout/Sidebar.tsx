'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useMemo } from 'react';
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
  UserCircle,
  ShoppingBag,
  Dumbbell,
  Waves,
  UtensilsCrossed,
  Coffee,
  Sparkles,
  Shirt,
  CalendarDays,
  Headphones,
  Car,
  ChevronDown,
  ChevronUp,
  TrendingUp
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/contexts/AuthContext';

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  module: string; // Module name for permission check
  submodule?: string; // Optional submodule name
}

interface NavGroup {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
  module: string; // Module name for permission check
}

// Standalone navigation items (not in groups)
const dashboardItem: NavItem = {
  title: 'Dashboard',
  href: '/dashboard',
  icon: LayoutDashboard,
  module: 'dashboard',
};

const staffItem: NavItem = {
  title: 'Staff',
  href: '/dashboard/staff',
  icon: Users,
  module: 'staff',
};

const settingsItem: NavItem = {
  title: 'Settings',
  href: '/dashboard/settings',
  icon: Settings,
  module: 'settings',
};

// Navigation groups
const navigationGroups: NavGroup[] = [
  {
    title: 'Rooms',
    icon: HotelIcon,
    module: 'rooms',
    items: [
      {
        title: 'Rooms',
        href: '/dashboard/rooms',
        icon: HotelIcon,
        module: 'rooms',
        submodule: 'access',
      },
      {
        title: 'Room Service',
        href: '/dashboard/room-service',
        icon: Coffee,
        module: 'rooms',
        submodule: 'roomService',
      },
    ],
  },
  {
    title: 'Booking',
    icon: Calendar,
    module: 'booking',
    items: [
      {
        title: 'Bookings',
        href: '/dashboard/bookings',
        icon: Calendar,
        module: 'booking',
        submodule: 'bookings',
      },
      {
        title: 'Events & Meetings',
        href: '/dashboard/events',
        icon: CalendarDays,
        module: 'booking',
        submodule: 'events',
      },
    ],
  },
  {
    title: 'Guests',
    icon: UserCircle,
    module: 'guests',
    items: [
      {
        title: 'Guests',
        href: '/dashboard/guests',
        icon: UserCircle,
        module: 'guests',
        submodule: 'guests',
      },
      {
        title: 'Concierge',
        href: '/dashboard/concierge',
        icon: Headphones,
        module: 'guests',
        submodule: 'concierge',
      },
    ],
  },
  {
    title: 'POS',
    icon: ShoppingCart,
    module: 'pos',
    items: [
      {
        title: 'Point of Sale',
        href: '/dashboard/pos',
        icon: ShoppingCart,
        module: 'pos',
        submodule: 'pointOfSale',
      },
      {
        title: 'Orders',
        href: '/dashboard/orders',
        icon: ClipboardList,
        module: 'pos',
        submodule: 'orders',
      },
    ],
  },
  {
    title: 'Inventory',
    icon: Package,
    module: 'inventory',
    items: [
      {
        title: 'Inventory',
        href: '/dashboard/inventory',
        icon: Package,
        module: 'inventory',
        submodule: 'inventory',
      },
      {
        title: 'Procurement',
        href: '/dashboard/procurement',
        icon: ShoppingBag,
        module: 'inventory',
        submodule: 'procurement.access',
      },
    ],
  },
  {
    title: 'Facilities',
    icon: Dumbbell,
    module: 'facilities',
    items: [
      {
        title: 'Fitness Center',
        href: '/dashboard/fitness',
        icon: Dumbbell,
        module: 'facilities',
        submodule: 'fitness',
      },
      {
        title: 'Swimming Pool',
        href: '/dashboard/pool',
        icon: Waves,
        module: 'facilities',
        submodule: 'pool',
      },
      {
        title: 'Restaurant',
        href: '/dashboard/restaurant',
        icon: UtensilsCrossed,
        module: 'facilities',
        submodule: 'restaurant',
      },
      {
        title: 'Spa & Wellness',
        href: '/dashboard/spa',
        icon: Sparkles,
        module: 'facilities',
        submodule: 'spa',
      },
      {
        title: 'Laundry Service',
        href: '/dashboard/laundry',
        icon: Shirt,
        module: 'facilities',
        submodule: 'laundry',
      },
      {
        title: 'Parking',
        href: '/dashboard/parking',
        icon: Car,
        module: 'facilities',
        submodule: 'parking',
      },
    ],
  },
  {
    title: 'Finance & Reports',
    icon: FileText,
    module: 'finance',
    items: [
      {
        title: 'Expenses',
        href: '/dashboard/expenses',
        icon: DollarSign,
        module: 'finance',
        submodule: 'expenses',
      },
      {
        title: 'Unexpected Income',
        href: '/dashboard/unexpected-income',
        icon: TrendingUp,
        module: 'finance',
        submodule: 'unexpectedIncome',
      },
      {
        title: 'Reports',
        href: '/dashboard/reports',
        icon: FileText,
        module: 'finance',
        submodule: 'reports',
      },
    ],
  },
];

interface SidebarProps {
  hotelName?: string;
}

export function Sidebar({ hotelName }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { hasPermission, hasAssignedRole, customRole, loading: permissionsLoading } = usePermissions();
  
  // Track which groups are expanded
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  // Filter groups based on permissions (show if user has access to any item)
  const filteredGroups = useMemo(() => {
    if (permissionsLoading) return [];
    const permissionCheck = hasPermission;
    return navigationGroups.filter(group => {
      // Check if user has access to the module
      if (!permissionCheck(group.module as any, 'access')) {
        // For modules without 'access', check if any item is accessible
        return group.items.some(item => {
          if (item.submodule) {
            // Handle nested submodules like "procurement.access"
            if (item.submodule.includes('.')) {
              const parts = item.submodule.split('.');
              return permissionCheck(item.module as any, parts[0]) && 
                     permissionCheck(item.module as any, item.submodule);
            }
            return permissionCheck(item.module as any, item.submodule);
          }
          return permissionCheck(item.module as any);
        });
      }
      return true;
    });
  }, [hasPermission, permissionsLoading]);

  // Filter standalone items based on permissions
  const showDashboard = !permissionsLoading && hasPermission('dashboard');
  const showStaff = !permissionsLoading && hasPermission('staff');
  const showSettings = !permissionsLoading && hasPermission('settings');

  // Don't show sidebar if user has no assigned role
  if (!permissionsLoading && !hasAssignedRole()) {
    return (
      <div className="flex h-full flex-col bg-gray-900 text-white items-center justify-center p-6">
        <div className="text-center">
          <p className="text-lg font-semibold mb-2">No Role Assigned</p>
          <p className="text-sm text-gray-400">
            Please contact your administrator to assign a role.
          </p>
        </div>
      </div>
    );
  }

  // Auto-expand groups that contain the active pathname
  useEffect(() => {
    if (permissionsLoading) return;
    
    const activeGroups = new Set<string>();
    filteredGroups.forEach(group => {
      const hasActiveItem = group.items.some(item => {
        const hasAccess = item.submodule
          ? hasPermission(item.module as any, item.submodule)
          : hasPermission(item.module as any);
        return hasAccess && pathname === item.href;
      });
      if (hasActiveItem) {
        activeGroups.add(group.title);
      }
    });
    setExpandedGroups(activeGroups);
  }, [pathname, filteredGroups, hasPermission, permissionsLoading]);

  const toggleGroup = (groupTitle: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupTitle)) {
        next.delete(groupTitle);
      } else {
        next.add(groupTitle);
      }
      return next;
    });
  };

  const renderNavItem = (item: NavItem, isSubItem = false) => {
    const isActive = pathname === item.href;
    const Icon = item.icon;

    // Check permission
    const hasAccess = item.submodule
      ? hasPermission(item.module as any, item.submodule)
      : hasPermission(item.module as any);

    if (!hasAccess) {
      return null;
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
          isSubItem && 'pl-8',
          isActive
            ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
            : 'text-gray-300 hover:bg-gray-800 hover:text-white'
        )}
      >
        <Icon className="h-5 w-5 shrink-0" />
        <span>{item.title}</span>
      </Link>
    );
  };

  const renderGroup = (group: NavGroup) => {
    const isExpanded = expandedGroups.has(group.title);
    const GroupIcon = group.icon;
    
    // Filter items within group based on permissions
    const accessibleItems = group.items.filter(item => {
      const hasAccess = item.submodule
        ? hasPermission(item.module as any, item.submodule)
        : hasPermission(item.module as any);
      return hasAccess;
    });

    // Don't render group if user has no access to any items
    if (accessibleItems.length === 0) {
      return null;
    }

    // Check if any item in group is active
    const hasActiveItem = accessibleItems.some(item => pathname === item.href);
    const isGroupActive = hasActiveItem;

    return (
      <div key={group.title} className="space-y-1">
        <button
          onClick={() => toggleGroup(group.title)}
          className={cn(
            'w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
            isGroupActive
              ? 'bg-gray-800 text-white'
              : 'text-gray-300 hover:bg-gray-800 hover:text-white'
          )}
        >
          <div className="flex items-center gap-3">
            <GroupIcon className="h-5 w-5 shrink-0" />
            <span>{group.title}</span>
          </div>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" />
          )}
        </button>
        {isExpanded && (
          <div className="space-y-1 pl-1">
            {accessibleItems.map(item => renderNavItem(item, true))}
          </div>
        )}
      </div>
    );
  };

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
          {/* Dashboard - Always at top */}
          {showDashboard && renderNavItem(dashboardItem)}

          {/* Navigation Groups */}
          {filteredGroups.map(group => renderGroup(group))}

          {/* Staff - Standalone */}
          {showStaff && renderNavItem(staffItem)}

          {/* Settings - Always at bottom */}
          {showSettings && renderNavItem(settingsItem)}
        </nav>
      </ScrollArea>

      {/* Footer - User Role Badge */}
      <div className="border-t border-gray-800 p-4">
        <div className="rounded-lg bg-gray-800 px-3 py-2">
          <p className="text-xs text-gray-400">Your Role</p>
          <p className="text-sm font-medium">
            {user?.role === 'super_admin'
              ? 'Super Admin'
              : customRole?.name
              ? customRole.name
              : 'No Role'}
          </p>
        </div>
      </div>
    </div>
  );
}
