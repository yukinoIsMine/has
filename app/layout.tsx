import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Hotel Management System - Professional HMS with POS Integration",
    template: "%s | HMS"
  },
  description: "Comprehensive multi-tenant SaaS ERP system for hotel management. Seamless integration between front office operations, guest room accounting, POS transactions, and financial reporting.",
  keywords: [
    "hotel management system",
    "HMS",
    "hotel ERP",
    "POS system",
    "hotel booking",
    "property management",
    "multi-tenant hotel software",
    "hotel accounting",
    "room management",
    "hotel operations"
  ],
  authors: [{ name: "HMS Development Team" }],
  creator: "HMS",
  publisher: "HMS",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Hotel Management System",
    title: "Hotel Management System - Professional HMS with POS Integration",
    description: "Comprehensive multi-tenant SaaS ERP system for hotel management with integrated POS, booking management, and financial reporting.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Hotel Management System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hotel Management System - Professional HMS with POS Integration",
    description: "Comprehensive multi-tenant SaaS ERP system for hotel management with integrated POS, booking management, and financial reporting.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png' },
    ],
  },
  manifest: '/manifest.json',
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
  },
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': '/#webapp',
        'name': 'Hotel Management System',
        'description': 'Comprehensive multi-tenant SaaS ERP system for hotel management with integrated POS, booking management, and financial reporting.',
        'url': '/',
        'applicationCategory': 'BusinessApplication',
        'operatingSystem': 'Web Browser',
        'offers': {
          '@type': 'Offer',
          'price': '0',
          'priceCurrency': 'USD',
        },
        'featureList': [
          'Multi-tenant hotel management',
          'Room booking and management',
          'Point of Sale (POS) integration',
          'Financial reporting',
          'Guest management',
          'Staff management',
          'Inventory tracking',
          'Expense management'
        ],
      },
      {
        '@type': 'Organization',
        '@id': '/#organization',
        'name': 'Hotel Management System',
        'url': '/',
        'logo': {
          '@type': 'ImageObject',
          'url': '/icon-512.png',
        },
        'sameAs': [],
      },
      {
        '@type': 'SoftwareApplication',
        'name': 'Hotel Management System',
        'applicationCategory': 'BusinessApplication',
        'operatingSystem': 'Web, iOS, Android',
        'offers': {
          '@type': 'Offer',
          'price': '0',
          'priceCurrency': 'USD',
        },
      },
    ],
  };

  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
