import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  doc, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  serverTimestamp,
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { SpaAppointment, AppointmentStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useBookings } from '@/hooks/useBookings';

export const useSpaAppointments = () => {
  const [appointments, setAppointments] = useState<SpaAppointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { getBookingById, updateBooking } = useBookings();

  const getAppointmentById = async (id: string): Promise<SpaAppointment | null> => {
    if (!selectedHotel) return null;
    try {
      const appointmentDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'spaAppointments', id));
      if (appointmentDoc.exists()) {
        const data = appointmentDoc.data();
        return {
          id: appointmentDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          appointmentDate: data.appointmentDate?.toDate() || new Date(),
          startTime: data.startTime?.toDate() || new Date(),
          endTime: data.endTime?.toDate() || new Date(),
          completedAt: data.completedAt?.toDate() || undefined,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as SpaAppointment;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createAppointment = async (data: Omit<SpaAppointment, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'spaAppointments'), {
        ...rest,
        appointmentDate: Timestamp.fromDate(data.appointmentDate),
        startTime: Timestamp.fromDate(data.startTime),
        endTime: Timestamp.fromDate(data.endTime),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateAppointment = async (id: string, data: Partial<SpaAppointment>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const updateData: Record<string, unknown> = { ...rest, updatedAt: serverTimestamp() };
      if (data.appointmentDate) updateData.appointmentDate = Timestamp.fromDate(data.appointmentDate);
      if (data.startTime) updateData.startTime = Timestamp.fromDate(data.startTime);
      if (data.endTime) updateData.endTime = Timestamp.fromDate(data.endTime);
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'spaAppointments', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateAppointmentStatus = async (id: string, status: AppointmentStatus) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Get the current appointment to check payment method and bookingId
      const currentAppointment = await getAppointmentById(id);
      if (!currentAppointment) {
        throw new Error('Appointment not found');
      }

      const updateData: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };

      // If status is being changed to "completed"
      if (status === 'completed') {
        // Check if appointment was already completed (to prevent double-counting)
        const wasAlreadyCompleted = currentAppointment.completedAt !== undefined && currentAppointment.completedAt !== null;
        
        // Set completedAt timestamp (only if not already set)
        if (!wasAlreadyCompleted) {
          updateData.completedAt = serverTimestamp();
        }

        // If payment method is charge_to_room and bookingId exists, update booking balance
        // Only update if appointment was NOT already completed (to prevent double-counting)
        if (currentAppointment.paymentMethod === 'charge_to_room' && currentAppointment.bookingId && !wasAlreadyCompleted) {
          const booking = await getBookingById(currentAppointment.bookingId);
          if (booking) {
            await updateBooking(currentAppointment.bookingId, {
              balance: (booking.balance || 0) + currentAppointment.price,
              totalAmount: (booking.totalAmount || 0) + currentAppointment.price,
            });
          }
        }

        // If payment method is cash or card, mark as paid (only if not already paid)
        if ((currentAppointment.paymentMethod === 'cash' || currentAppointment.paymentMethod === 'card') && !currentAppointment.paid) {
          updateData.paid = true;
        }
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'spaAppointments', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteAppointment = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'spaAppointments', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setAppointments([]);
      return;
    }
    setLoading(true);
    setError(null);
    // Use single orderBy to avoid composite index requirement
    const q = query(collection(db, 'hotels', selectedHotel.id, 'spaAppointments'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const appointmentsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          appointmentDate: data.appointmentDate?.toDate() || new Date(),
          startTime: data.startTime?.toDate() || new Date(),
          endTime: data.endTime?.toDate() || new Date(),
          completedAt: data.completedAt?.toDate() || undefined,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as SpaAppointment;
      });
      // Sort by appointmentDate and startTime in memory
      appointmentsData.sort((a, b) => {
        const dateCompare = b.appointmentDate.getTime() - a.appointmentDate.getTime();
        if (dateCompare !== 0) return dateCompare;
        return b.startTime.getTime() - a.startTime.getTime();
      });
      setAppointments(appointmentsData);
      setLoading(false);
    }, (err) => {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching spa appointments:', err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { appointments, loading, error, getAppointmentById, createAppointment, updateAppointment, updateAppointmentStatus, deleteAppointment };
};
