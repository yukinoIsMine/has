'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Car, Search } from 'lucide-react';
import { useParkingSpaces } from '@/hooks/useParkingSpaces';
import { useParkingRecords } from '@/hooks/useParkingRecords';
import { ParkingSpace, ParkingRecord, ParkingStatus } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';

const statusColors: Record<ParkingStatus, string> = {
  available: 'bg-green-100 text-green-800',
  occupied: 'bg-blue-100 text-blue-800',
  reserved: 'bg-yellow-100 text-yellow-800',
  maintenance: 'bg-red-100 text-red-800',
};

export default function ParkingPage() {
  const { spaces, loading: spacesLoading } = useParkingSpaces();
  const { records, loading: recordsLoading } = useParkingRecords();
  const [activeTab, setActiveTab] = useState('spaces');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSpaces = spaces.filter(s => s.spaceNumber.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredRecords = records.filter(r =>
    r.guestName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.licensePlate.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    totalSpaces: spaces.length,
    availableSpaces: spaces.filter(s => s.status === 'available').length,
    occupiedSpaces: spaces.filter(s => s.status === 'occupied').length,
    activeRecords: records.filter(r => !r.exitTime).length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Parking Management</h1>
          <p className="text-gray-600 mt-1">Manage parking spaces and vehicle records</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Spaces</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalSpaces}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.availableSpaces}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Occupied</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.occupiedSpaces}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Vehicles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">{stats.activeRecords}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="spaces">Parking Spaces</TabsTrigger>
            <TabsTrigger value="records">Vehicle Records</TabsTrigger>
          </TabsList>

          <TabsContent value="spaces" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Parking Spaces</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search spaces..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Space
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {spacesLoading ? (
                  <div className="text-center py-12">Loading...</div>
                ) : filteredSpaces.length === 0 ? (
                  <div className="text-center py-12">
                    <Car className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No spaces found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Space Number</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSpaces.map((space) => (
                        <TableRow key={space.id}>
                          <TableCell className="font-medium">{space.spaceNumber}</TableCell>
                          <TableCell className="capitalize">{space.type.replace('_', ' ')}</TableCell>
                          <TableCell>{space.location || '-'}</TableCell>
                          <TableCell>
                            <Badge className={statusColors[space.status]} variant="outline">
                              {space.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="records" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Vehicle Records</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search records..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Register Vehicle
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {recordsLoading ? (
                  <div className="text-center py-12">Loading...</div>
                ) : filteredRecords.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No records found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Guest</TableHead>
                        <TableHead>License Plate</TableHead>
                        <TableHead>Vehicle</TableHead>
                        <TableHead>Space</TableHead>
                        <TableHead>Entry Time</TableHead>
                        <TableHead>Exit Time</TableHead>
                        <TableHead>Total Fee</TableHead>
                        <TableHead>Paid</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell className="font-medium">{record.guestName}</TableCell>
                          <TableCell>{record.licensePlate}</TableCell>
                          <TableCell>{record.vehicleMake && record.vehicleModel ? `${record.vehicleMake} ${record.vehicleModel}` : '-'}</TableCell>
                          <TableCell>{record.spaceNumber || '-'}</TableCell>
                          <TableCell>{record.entryTime.toLocaleString('en-US')}</TableCell>
                          <TableCell>{record.exitTime ? record.exitTime.toLocaleString('en-US') : '-'}</TableCell>
                          <TableCell>{formatCurrency(record.totalFee)}</TableCell>
                          <TableCell>
                            <Badge variant={record.paid ? 'default' : 'secondary'}>
                              {record.paid ? 'Yes' : 'No'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
