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
import { EventBooking, EventStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useEventBookings = () => {
  const [bookings, setBookings] = useState<EventBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getBookingById = async (id: string): Promise<EventBooking | null> => {
    if (!selectedHotel) return null;
    try {
      const bookingDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'eventBookings', id));
      if (bookingDoc.exists()) {
        const data = bookingDoc.data();
        return {
          id: bookingDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          eventDate: data.eventDate?.toDate() || new Date(),
          startTime: data.startTime?.toDate() || new Date(),
          endTime: data.endTime?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as EventBooking;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createBooking = async (data: Omit<EventBooking, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'eventBookings'), {
        ...rest,
        eventDate: Timestamp.fromDate(data.eventDate),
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

  const updateBooking = async (id: string, data: Partial<EventBooking>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const updateData: Record<string, unknown> = { ...rest, updatedAt: serverTimestamp() };
      if (data.eventDate) updateData.eventDate = Timestamp.fromDate(data.eventDate);
      if (data.startTime) updateData.startTime = Timestamp.fromDate(data.startTime);
      if (data.endTime) updateData.endTime = Timestamp.fromDate(data.endTime);
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'eventBookings', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateBookingStatus = async (id: string, status: EventStatus) => {
    return updateBooking(id, { status });
  };

  const deleteBooking = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'eventBookings', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setBookings([]));
      return;
    }
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });
    // Use single orderBy to avoid composite index requirement
    const q = query(collection(db, 'hotels', selectedHotel.id, 'eventBookings'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bookingsData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          eventDate: data.eventDate?.toDate() || new Date(),
          startTime: data.startTime?.toDate() || new Date(),
          endTime: data.endTime?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as EventBooking;
      });
      // Sort by eventDate and startTime in memory
      bookingsData.sort((a, b) => {
        const dateCompare = b.eventDate.getTime() - a.eventDate.getTime();
        if (dateCompare !== 0) return dateCompare;
        return b.startTime.getTime() - a.startTime.getTime();
      });
      setBookings(bookingsData);
      setLoading(false);
    }, (err) => {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching event bookings:', err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { bookings, loading, error, getBookingById, createBooking, updateBooking, updateBookingStatus, deleteBooking };
};
