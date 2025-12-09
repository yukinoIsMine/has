import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Hotel Management System Dashboard - Manage bookings, rooms, POS, inventory, staff, and financial reports.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

