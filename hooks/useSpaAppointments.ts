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

export const useSpaAppointments = () => {
  const [appointments, setAppointments] = useState<SpaAppointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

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
      const { hotelId: _hotelId, ...rest } = data;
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
      const { hotelId: _hotelId, ...rest } = data;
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
    return updateAppointment(id, { status });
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
    const q = query(collection(db, 'hotels', selectedHotel.id, 'spaAppointments'), orderBy('appointmentDate', 'desc'), orderBy('startTime', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAppointments(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          appointmentDate: data.appointmentDate?.toDate() || new Date(),
          startTime: data.startTime?.toDate() || new Date(),
          endTime: data.endTime?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as SpaAppointment;
      }));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { appointments, loading, error, getAppointmentById, createAppointment, updateAppointment, updateAppointmentStatus, deleteAppointment };
};
