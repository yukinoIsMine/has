'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { SpaAppointment, PaymentMethod } from '@/types';
import { useSpaAppointments } from '@/hooks/useSpaAppointments';
import { useSpaTreatments } from '@/hooks/useSpaTreatments';
import { useBookings } from '@/hooks/useBookings';
import { useRooms } from '@/hooks/useRooms';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const appointmentSchema = z.object({
  guestName: z.string().min(2, 'Guest name is required'),
  bookingId: z.string().optional(),
  guestRoomNumber: z.string().optional(),
  guestPhone: z.string().optional(),
  treatmentId: z.string().min(1, 'Treatment is required'),
  therapistId: z.string().optional(),
  therapistName: z.string().optional(),
  appointmentDate: z.string().min(1, 'Appointment date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  specialRequests: z.string().optional(),
  medicalNotes: z.string().optional(),
  paymentMethod: z.enum(['cash', 'card', 'charge_to_room']),
  paid: z.boolean().optional(),
}).refine((data) => {
  // If payment method is cash or card, paid should be set
  if (data.paymentMethod === 'cash' || data.paymentMethod === 'card') {
    return data.paid === true;
  }
  return true;
}, {
  message: 'Payment must be marked as paid for cash or card payments',
  path: ['paid'],
});

type AppointmentFormData = z.infer<typeof appointmentSchema>;

interface AppointmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment?: SpaAppointment | null;
}

export function AppointmentFormDialog({ open, onOpenChange, appointment }: AppointmentFormDialogProps) {
  const { createAppointment, updateAppointment, loading } = useSpaAppointments();
  const { treatments } = useSpaTreatments();
  const { bookings, getBookingById } = useBookings();
  const { rooms } = useRooms();
  const { user } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<AppointmentFormData>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      guestName: '',
      bookingId: '',
      guestRoomNumber: '',
      guestPhone: '',
      treatmentId: '',
      therapistId: '',
      therapistName: '',
      appointmentDate: new Date().toISOString().split('T')[0],
      startTime: '10:00',
      specialRequests: '',
      medicalNotes: '',
      paymentMethod: 'charge_to_room',
      paid: false,
    },
  });

  const bookingId = watch('bookingId');
  const treatmentId = watch('treatmentId');
  const paymentMethod = watch('paymentMethod');
  const paid = watch('paid');
  const appointmentDate = watch('appointmentDate');
  const startTime = watch('startTime');

  // Auto-fill guest info when booking is selected
  useEffect(() => {
    if (bookingId) {
      setSelectedBookingId(bookingId);
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        const room = rooms.find(r => r.id === booking.roomId);
        if (room) {
          setValue('guestRoomNumber', room.number);
        }
        if (!appointment) {
          setValue('guestName', booking.guestDetails.name || '');
          setValue('guestPhone', booking.guestDetails.phone || '');
        }
      }
    } else {
      setSelectedBookingId('');
      if (!appointment) {
        setValue('guestRoomNumber', '');
      }
    }
  }, [bookingId, bookings, rooms, setValue, appointment]);

  // Auto-calculate endTime when treatment or startTime changes
  useEffect(() => {
    if (treatmentId && appointmentDate && startTime) {
      const treatment = treatments.find(t => t.id === treatmentId);
      if (treatment) {
        const [hours, minutes] = startTime.split(':').map(Number);
        const startDateTime = new Date(`${appointmentDate}T${startTime}:00`);
        const endDateTime = new Date(startDateTime.getTime() + treatment.duration * 60000);
        
        // Format end time as HH:MM
        const endHours = endDateTime.getHours().toString().padStart(2, '0');
        const endMinutes = endDateTime.getMinutes().toString().padStart(2, '0');
        // Note: endTime will be set when we submit, but we can show it in the UI
      }
    }
  }, [treatmentId, appointmentDate, startTime, treatments]);

  // Reset form when dialog opens/closes or appointment changes
  useEffect(() => {
    if (open) {
      if (appointment) {
        setValue('guestName', appointment.guestName);
        setValue('bookingId', appointment.bookingId || '');
        setValue('guestRoomNumber', appointment.guestRoomNumber || '');
        setValue('guestPhone', appointment.guestPhone || '');
        setValue('treatmentId', appointment.treatmentId);
        setValue('therapistId', appointment.therapistId || '');
        setValue('therapistName', appointment.therapistName || '');
        setValue('appointmentDate', new Date(appointment.appointmentDate).toISOString().split('T')[0]);
        setValue('startTime', new Date(appointment.startTime).toTimeString().slice(0, 5));
        setValue('specialRequests', appointment.specialRequests || '');
        setValue('medicalNotes', appointment.medicalNotes || '');
        setValue('paymentMethod', appointment.paymentMethod);
        setValue('paid', appointment.paid || false);
        if (appointment.bookingId) {
          setSelectedBookingId(appointment.bookingId);
        }
      } else {
        reset();
        setSelectedBookingId('');
      }
    }
  }, [open, appointment, setValue, reset]);

  const onSubmit = async (data: AppointmentFormData) => {
    setIsSubmitting(true);
    try {
      const treatment = treatments.find(t => t.id === data.treatmentId);
      if (!treatment) {
        toast.error('Treatment not found');
        return;
      }

      // Calculate endTime from startTime + duration
      const [hours, minutes] = data.startTime.split(':').map(Number);
      const appointmentDateObj = new Date(`${data.appointmentDate}T${data.startTime}:00`);
      const startTimeObj = new Date(appointmentDateObj);
      const endTimeObj = new Date(startTimeObj.getTime() + treatment.duration * 60000);

      // Build appointment data object, only including fields with values (Firestore doesn't accept undefined)
      const appointmentDataRaw: Record<string, unknown> = {
        hotelId: '', // Will be set by hook
        guestName: data.guestName,
        treatmentId: data.treatmentId,
        treatmentName: treatment.name,
        appointmentDate: appointmentDateObj,
        startTime: startTimeObj,
        endTime: endTimeObj,
        status: appointment?.status || 'scheduled',
        price: treatment.price,
        paymentMethod: data.paymentMethod,
        paid: data.paymentMethod === 'charge_to_room' ? false : (data.paid || false),
        createdBy: appointment?.createdBy || user?.uid || '',
      };

      // Only add optional fields if they have values
      if (data.bookingId && data.bookingId.trim()) {
        appointmentDataRaw.bookingId = data.bookingId;
      }

      if (data.guestRoomNumber && data.guestRoomNumber.trim()) {
        appointmentDataRaw.guestRoomNumber = data.guestRoomNumber.trim();
      }

      if (data.guestPhone && data.guestPhone.trim()) {
        appointmentDataRaw.guestPhone = data.guestPhone.trim();
      }

      if (data.therapistId && data.therapistId.trim()) {
        appointmentDataRaw.therapistId = data.therapistId.trim();
      }

      if (data.therapistName && data.therapistName.trim()) {
        appointmentDataRaw.therapistName = data.therapistName.trim();
      }

      if (data.specialRequests && data.specialRequests.trim()) {
        appointmentDataRaw.specialRequests = data.specialRequests.trim();
      }

      if (data.medicalNotes && data.medicalNotes.trim()) {
        appointmentDataRaw.medicalNotes = data.medicalNotes.trim();
      }

      const appointmentData = appointmentDataRaw as Omit<SpaAppointment, 'id' | 'createdAt' | 'updatedAt'>;

      if (appointment) {
        await updateAppointment(appointment.id, appointmentData);
        toast.success('Appointment updated successfully');
      } else {
        await createAppointment(appointmentData);
        toast.success('Appointment created successfully');
      }

      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(appointment ? 'Failed to update appointment' : 'Failed to create appointment');
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get available bookings (checked in or pending)
  const availableBookings = bookings.filter(b => 
    b.status === 'checked_in' || b.status === 'pending'
  );

  // Get active treatments
  const activeTreatments = treatments.filter(t => t.isActive);

  const selectedTreatment = treatments.find(t => t.id === treatmentId);
  const calculatedEndTime = selectedTreatment && appointmentDate && startTime
    ? (() => {
        const startDateTime = new Date(`${appointmentDate}T${startTime}:00`);
        const endDateTime = new Date(startDateTime.getTime() + selectedTreatment.duration * 60000);
        return endDateTime.toTimeString().slice(0, 5);
      })()
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{appointment ? 'Edit Appointment' : 'New Appointment'}</DialogTitle>
          <DialogDescription>
            {appointment ? 'Update appointment details' : 'Create a new spa appointment'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="guestName">Guest Name *</Label>
              <Input
                id="guestName"
                {...register('guestName')}
                placeholder="Enter guest name"
              />
              {errors.guestName && (
                <p className="text-sm text-red-500">{errors.guestName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestPhone">Guest Phone</Label>
              <Input
                id="guestPhone"
                {...register('guestPhone')}
                placeholder="Enter phone number"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="bookingId">Booking (Optional)</Label>
              <Select
                value={bookingId || undefined}
                onValueChange={(value) => {
                  if (value === 'none') {
                    setValue('bookingId', undefined);
                  } else {
                    setValue('bookingId', value);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select booking" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {availableBookings.map((booking) => (
                    <SelectItem key={booking.id} value={booking.id}>
                      {booking.guestDetails.name} - Room {rooms.find(r => r.id === booking.roomId)?.number || booking.roomId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestRoomNumber">Room Number</Label>
              <Input
                id="guestRoomNumber"
                {...register('guestRoomNumber')}
                placeholder="Auto-filled from booking"
                disabled={!!bookingId}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="treatmentId">Treatment *</Label>
            <Select
              value={treatmentId || undefined}
              onValueChange={(value) => setValue('treatmentId', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select treatment" />
              </SelectTrigger>
              <SelectContent>
                {activeTreatments.map((treatment) => (
                  <SelectItem key={treatment.id} value={treatment.id}>
                    {treatment.name} - {formatCurrency(treatment.price)} ({treatment.duration} min)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.treatmentId && (
              <p className="text-sm text-red-500">{errors.treatmentId.message}</p>
            )}
            {selectedTreatment && (
              <p className="text-sm text-gray-600">
                Price: {formatCurrency(selectedTreatment.price)} | Duration: {selectedTreatment.duration} minutes
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="therapistName">Therapist Name (Optional)</Label>
              <Input
                id="therapistName"
                {...register('therapistName')}
                placeholder="Enter therapist name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="appointmentDate">Appointment Date *</Label>
              <Input
                id="appointmentDate"
                type="date"
                {...register('appointmentDate')}
              />
              {errors.appointmentDate && (
                <p className="text-sm text-red-500">{errors.appointmentDate.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startTime">Start Time *</Label>
              <Input
                id="startTime"
                type="time"
                {...register('startTime')}
              />
              {errors.startTime && (
                <p className="text-sm text-red-500">{errors.startTime.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>End Time (Calculated)</Label>
              <Input
                value={calculatedEndTime || ''}
                disabled
                className="bg-gray-50"
              />
              <p className="text-xs text-gray-500">Auto-calculated from treatment duration</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method *</Label>
              <Select
                value={paymentMethod || undefined}
                onValueChange={(value) => {
                  setValue('paymentMethod', value as PaymentMethod);
                  if (value === 'charge_to_room') {
                    setValue('paid', false);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="charge_to_room">Charge to Room</SelectItem>
                </SelectContent>
              </Select>
              {errors.paymentMethod && (
                <p className="text-sm text-red-500">{errors.paymentMethod.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="paid">Payment Status</Label>
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="paid"
                  checked={paid || false}
                  onCheckedChange={(checked) => setValue('paid', checked as boolean)}
                  disabled={paymentMethod === 'charge_to_room' || !paymentMethod}
                />
                <Label htmlFor="paid" className="font-normal cursor-pointer">
                  Paid
                </Label>
              </div>
              {paymentMethod === 'charge_to_room' && (
                <p className="text-xs text-gray-500">Payment will be charged to room at checkout</p>
              )}
              {errors.paid && (
                <p className="text-sm text-red-500">{errors.paid.message}</p>
              )}
            </div>
          </div>

          {selectedTreatment && (
            <div className="p-4 bg-blue-50 rounded-lg">
              <div className="space-y-1">
                <Label className="text-sm text-gray-600">Total Price</Label>
                <div className="text-2xl font-bold text-blue-600">{formatCurrency(selectedTreatment.price)}</div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="specialRequests">Special Requests</Label>
            <Textarea
              id="specialRequests"
              {...register('specialRequests')}
              placeholder="Any special requests for the treatment..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="medicalNotes">Medical Notes</Label>
            <Textarea
              id="medicalNotes"
              {...register('medicalNotes')}
              placeholder="Allergies, injuries, medical conditions..."
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting || loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || loading}>
              {isSubmitting || loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {appointment ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                appointment ? 'Update Appointment' : 'Create Appointment'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
