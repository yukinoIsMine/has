'use client';

import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Edit, Trash2, Sparkles, Search, DollarSign } from 'lucide-react';
import { useSpaTreatments } from '@/hooks/useSpaTreatments';
import { useSpaAppointments } from '@/hooks/useSpaAppointments';
import { SpaTreatment, SpaAppointment, AppointmentStatus } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { TreatmentFormDialog } from '@/components/spa/TreatmentFormDialog';
import { AppointmentFormDialog } from '@/components/spa/AppointmentFormDialog';

export default function SpaPage() {
  const { treatments, loading: treatmentsLoading, deleteTreatment } = useSpaTreatments();
  const { appointments, loading: appointmentsLoading, updateAppointmentStatus, deleteAppointment } = useSpaAppointments();
  const [activeTab, setActiveTab] = useState('treatments');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'treatment' | 'appointment', id: string } | null>(null);
  const [treatmentDialogOpen, setTreatmentDialogOpen] = useState(false);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [selectedTreatment, setSelectedTreatment] = useState<SpaTreatment | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<SpaAppointment | null>(null);

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      if (itemToDelete.type === 'treatment') {
        await deleteTreatment(itemToDelete.id);
        toast.success('Treatment deleted');
      } else {
        await deleteAppointment(itemToDelete.id);
        toast.success('Appointment deleted');
      }
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    } catch {
      toast.error('Failed to delete');
    }
  };

  const filteredTreatments = treatments.filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredAppointments = appointments.filter(a => a.guestName.toLowerCase().includes(searchQuery.toLowerCase()));

  // Calculate spa revenue
  const spaRevenue = useMemo(() => {
    return appointments
      .filter(a => a.status === 'completed')
      .reduce((sum, a) => {
        const appointmentTotal = Number(a.price) || 0;
        
        // Skip if charged to room with bookingId (already counted in room revenue)
        if (a.paymentMethod === 'charge_to_room' && a.bookingId) {
          return sum;
        }
        
        // Count if paid (cash/card) or no bookingId
        if (a.paid || !a.bookingId) {
          return sum + appointmentTotal;
        }
        
        return sum;
      }, 0);
  }, [appointments]);

  const stats = {
    totalTreatments: treatments.length,
    activeTreatments: treatments.filter(t => t.isActive).length,
    totalAppointments: appointments.length,
    todayAppointments: appointments.filter(a => {
      const today = new Date();
      const apptDate = new Date(a.appointmentDate);
      return apptDate.toDateString() === today.toDateString();
    }).length,
    spaRevenue,
  };

  const getStatusBadgeVariant = (status: AppointmentStatus) => {
    switch (status) {
      case 'scheduled':
        return 'outline';
      case 'confirmed':
        return 'default';
      case 'in_progress':
        return 'secondary';
      case 'completed':
        return 'default';
      case 'cancelled':
        return 'destructive';
      case 'no_show':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getStatusBadgeColor = (status: AppointmentStatus) => {
    switch (status) {
      case 'scheduled':
        return 'bg-gray-100 text-gray-800';
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'no_show':
        return 'bg-gray-100 text-gray-800';
      default:
        return '';
    }
  };

  const handleEditTreatment = (treatment: SpaTreatment) => {
    setSelectedTreatment(treatment);
    setTreatmentDialogOpen(true);
  };

  const handleAddTreatment = () => {
    setSelectedTreatment(null);
    setTreatmentDialogOpen(true);
  };

  const handleEditAppointment = (appointment: SpaAppointment) => {
    setSelectedAppointment(appointment);
    setAppointmentDialogOpen(true);
  };

  const handleAddAppointment = () => {
    setSelectedAppointment(null);
    setAppointmentDialogOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Spa & Wellness</h1>
          <p className="text-gray-600 mt-1">Manage treatments and appointments</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Treatments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalTreatments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.activeTreatments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Appointments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalAppointments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.todayAppointments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-gray-600">Spa Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-gray-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.spaRevenue)}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="treatments">Treatments</TabsTrigger>
            <TabsTrigger value="appointments">Appointments</TabsTrigger>
          </TabsList>

          <TabsContent value="treatments" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Treatments</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search treatments..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={handleAddTreatment}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Treatment
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {treatmentsLoading ? (
                  <div className="text-center py-12">Loading...</div>
                ) : filteredTreatments.length === 0 ? (
                  <div className="text-center py-12">
                    <Sparkles className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No treatments found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTreatments.map((treatment) => (
                        <TableRow key={treatment.id}>
                          <TableCell className="font-medium">{treatment.name}</TableCell>
                          <TableCell className="capitalize">{treatment.category.replace('_', ' ')}</TableCell>
                          <TableCell>{treatment.duration} min</TableCell>
                          <TableCell>{formatCurrency(treatment.price)}</TableCell>
                          <TableCell>
                            <Badge variant={treatment.isActive ? 'default' : 'secondary'}>
                              {treatment.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => handleEditTreatment(treatment)}
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600"
                                onClick={() => {
                                  setItemToDelete({ type: 'treatment', id: treatment.id });
                                  setDeleteDialogOpen(true);
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appointments" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Appointments</CardTitle>
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search appointments..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 w-64"
                      />
                    </div>
                    <Button onClick={handleAddAppointment}>
                      <Plus className="h-4 w-4 mr-2" />
                      New Appointment
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {appointmentsLoading ? (
                  <div className="text-center py-12">Loading...</div>
                ) : filteredAppointments.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-600">No appointments found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Guest</TableHead>
                        <TableHead>Treatment</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAppointments.map((appointment) => (
                        <TableRow key={appointment.id}>
                          <TableCell className="font-medium">{appointment.guestName}</TableCell>
                          <TableCell>{appointment.treatmentName}</TableCell>
                          <TableCell>
                            {appointment.appointmentDate.toLocaleDateString('en-US')} {appointment.startTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                          </TableCell>
                          <TableCell>{formatCurrency(appointment.price)}</TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Badge variant="outline" className="text-xs">
                                {appointment.paymentMethod === 'charge_to_room' ? 'Charge to Room' : 
                                 appointment.paymentMethod === 'cash' ? 'Cash' : 'Card'}
                              </Badge>
                              {appointment.paid && (
                                <div className="text-xs text-green-600 font-medium">Paid</div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={getStatusBadgeVariant(appointment.status)}
                              className={getStatusBadgeColor(appointment.status)}
                            >
                              {appointment.status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => handleEditAppointment(appointment)}
                              >
                                <Edit className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                              {appointment.status === 'scheduled' && (
                                <Button variant="outline" size="sm" onClick={() => updateAppointmentStatus(appointment.id, 'confirmed')}>
                                  Confirm
                                </Button>
                              )}
                              {appointment.status === 'confirmed' && (
                                <Button variant="outline" size="sm" onClick={() => updateAppointmentStatus(appointment.id, 'in_progress')}>
                                  Start
                                </Button>
                              )}
                              {appointment.status === 'in_progress' && (
                                <Button variant="outline" size="sm" onClick={() => updateAppointmentStatus(appointment.id, 'completed')}>
                                  Complete
                                </Button>
                              )}
                            </div>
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

      <TreatmentFormDialog
        open={treatmentDialogOpen}
        onOpenChange={(open) => {
          setTreatmentDialogOpen(open);
          if (!open) setSelectedTreatment(null);
        }}
        treatment={selectedTreatment}
      />

      <AppointmentFormDialog
        open={appointmentDialogOpen}
        onOpenChange={(open) => {
          setAppointmentDialogOpen(open);
          if (!open) setSelectedAppointment(null);
        }}
        appointment={selectedAppointment}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this {itemToDelete?.type}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setItemToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
