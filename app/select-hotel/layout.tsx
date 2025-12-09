import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Select Hotel',
  description: 'Choose your hotel to access the management dashboard - Multi-tenant hotel management system.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function SelectHotelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

