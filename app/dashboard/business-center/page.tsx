'use client';

import { DashboardLayout } from '@/components/layout/DashboardLayout';

export default function BusinessCenterPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Business Center</h1>
          <p className="text-gray-600 mt-1">Business center services and facilities</p>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-gray-500">Business center page coming soon...</p>
        </div>
      </div>
    </DashboardLayout>
  );
}

