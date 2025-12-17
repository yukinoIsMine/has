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
import { Booking, BookingStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useBookings = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const [dateFilter, setDateFilter] = useState<{ startDate?: Date; endDate?: Date }>({});

  const fetchBookings = (startDate?: Date, endDate?: Date) => {
    setDateFilter({ startDate, endDate });
  };

  const getBookingById = async (id: string): Promise<Booking | null> => {
    if (!selectedHotel) return null;
    
    try {
      const bookingDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'bookings', id));
      if (bookingDoc.exists()) {
        return {
          id: bookingDoc.id,
          ...bookingDoc.data(),
          hotelId: selectedHotel.id,
          checkIn: bookingDoc.data().checkIn?.toDate() || new Date(),
          checkOut: bookingDoc.data().checkOut?.toDate() || new Date(),
          createdAt: bookingDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: bookingDoc.data().updatedAt?.toDate() || new Date(),
        } as Booking;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching booking:', err);
      return null;
    }
  };

  const createBooking = async (bookingData: Omit<Booking, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Don't include hotelId in the document data since it's in the path
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = bookingData;
      
      // Filter out undefined values from guestDetails (Firestore doesn't accept undefined)
      const cleanGuestDetails = Object.fromEntries(
        Object.entries(dataWithoutHotelId.guestDetails).filter(([, value]) => value !== undefined)
      );
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'bookings'), {
        ...dataWithoutHotelId,
        guestDetails: cleanGuestDetails,
        checkIn: Timestamp.fromDate(bookingData.checkIn),
        checkOut: Timestamp.fromDate(bookingData.checkOut),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the bookings list
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateBooking = async (id: string, bookingData: Partial<Booking>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // Remove hotelId from update data
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = bookingData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      // Filter out undefined values from guestDetails if present (Firestore doesn't accept undefined)
      if (bookingData.guestDetails) {
        updateData.guestDetails = Object.fromEntries(
          Object.entries(bookingData.guestDetails).filter(([, value]) => value !== undefined)
        );
      }

      // Convert dates to Timestamps if present
      if (bookingData.checkIn) {
        updateData.checkIn = Timestamp.fromDate(bookingData.checkIn);
      }
      if (bookingData.checkOut) {
        updateData.checkOut = Timestamp.fromDate(bookingData.checkOut);
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'bookings', id), updateData);
      // Real-time listener will automatically update the bookings list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateBookingStatus = async (id: string, status: BookingStatus) => {
    return updateBooking(id, { status });
  };

  const checkIn = async (id: string) => {
    return updateBookingStatus(id, 'checked_in');
  };

  const checkOut = async (id: string) => {
    return updateBookingStatus(id, 'checked_out');
  };

  const cancelBooking = async (id: string) => {
    return updateBookingStatus(id, 'cancelled');
  };

  const deleteBooking = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'bookings', id));
      // Real-time listener will automatically update the bookings list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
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

    // Use subcollection: hotels/{hotelId}/bookings
    const bookingsRef = collection(db, 'hotels', selectedHotel.id, 'bookings');
    const q = query(bookingsRef, orderBy('checkIn', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let bookingsData: Booking[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          checkIn: doc.data().checkIn?.toDate() || new Date(),
          checkOut: doc.data().checkOut?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as Booking));

        // Filter by date range if provided
        const { startDate, endDate } = dateFilter;
        if (startDate || endDate) {
          bookingsData = bookingsData.filter(booking => {
            if (startDate && booking.checkOut < startDate) return false;
            if (endDate && booking.checkIn > endDate) return false;
            return true;
          });
        }

        setBookings(bookingsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching bookings:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel, dateFilter]);

  return {
    bookings,
    loading,
    error,
    fetchBookings,
    getBookingById,
    createBooking,
    updateBooking,
    updateBookingStatus,
    checkIn,
    checkOut,
    cancelBooking,
    deleteBooking,
  };
};
