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
  Timestamp,
  where
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { RestaurantReservation, ReservationStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRestaurantReservations = () => {
  const [reservations, setReservations] = useState<RestaurantReservation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getReservationById = async (id: string): Promise<RestaurantReservation | null> => {
    if (!selectedHotel) return null;
    
    try {
      const reservationDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantReservations', id));
      if (reservationDoc.exists()) {
        return {
          id: reservationDoc.id,
          ...reservationDoc.data(),
          hotelId: selectedHotel.id,
          reservationDate: reservationDoc.data().reservationDate?.toDate() || new Date(),
          reservationTime: reservationDoc.data().reservationTime?.toDate() || new Date(),
          confirmedAt: reservationDoc.data().confirmedAt?.toDate(),
          seatedAt: reservationDoc.data().seatedAt?.toDate(),
          completedAt: reservationDoc.data().completedAt?.toDate(),
          createdAt: reservationDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: reservationDoc.data().updatedAt?.toDate() || new Date(),
        } as RestaurantReservation;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching reservation:', err);
      return null;
    }
  };

  const createReservation = async (reservationData: Omit<RestaurantReservation, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const { hotelId: _hotelId, ...dataWithoutHotelId } = reservationData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'restaurantReservations'), {
        ...dataWithoutHotelId,
        reservationDate: Timestamp.fromDate(reservationData.reservationDate),
        reservationTime: Timestamp.fromDate(reservationData.reservationTime),
        confirmedAt: reservationData.confirmedAt ? Timestamp.fromDate(reservationData.confirmedAt) : null,
        seatedAt: reservationData.seatedAt ? Timestamp.fromDate(reservationData.seatedAt) : null,
        completedAt: reservationData.completedAt ? Timestamp.fromDate(reservationData.completedAt) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateReservation = async (id: string, reservationData: Partial<RestaurantReservation>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      const { hotelId: _hotelId, ...dataWithoutHotelId } = reservationData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      if (reservationData.reservationDate) {
        updateData.reservationDate = Timestamp.fromDate(reservationData.reservationDate);
      }
      if (reservationData.reservationTime) {
        updateData.reservationTime = Timestamp.fromDate(reservationData.reservationTime);
      }
      if (reservationData.confirmedAt !== undefined) {
        updateData.confirmedAt = reservationData.confirmedAt ? Timestamp.fromDate(reservationData.confirmedAt) : null;
      }
      if (reservationData.seatedAt !== undefined) {
        updateData.seatedAt = reservationData.seatedAt ? Timestamp.fromDate(reservationData.seatedAt) : null;
      }
      if (reservationData.completedAt !== undefined) {
        updateData.completedAt = reservationData.completedAt ? Timestamp.fromDate(reservationData.completedAt) : null;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantReservations', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateReservationStatus = async (id: string, status: ReservationStatus) => {
    return updateReservation(id, { status });
  };

  const confirmReservation = async (id: string, confirmedBy: string) => {
    return updateReservation(id, { 
      status: 'confirmed',
      confirmed: true,
      confirmedBy,
      confirmedAt: new Date(),
    });
  };

  const seatReservation = async (id: string) => {
    return updateReservation(id, { 
      status: 'seated',
      seatedAt: new Date(),
    });
  };

  const completeReservation = async (id: string) => {
    return updateReservation(id, { 
      status: 'completed',
      completedAt: new Date(),
    });
  };

  const cancelReservation = async (id: string) => {
    return updateReservationStatus(id, 'cancelled');
  };

  const deleteReservation = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantReservations', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setReservations([]);
      return;
    }
    
    setLoading(true);
    setError(null);

    const reservationsRef = collection(db, 'hotels', selectedHotel.id, 'restaurantReservations');
    // Order by reservationDate only to avoid requiring a composite index
    const q = query(reservationsRef, orderBy('reservationDate', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const reservationsData: RestaurantReservation[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          reservationDate: doc.data().reservationDate?.toDate() || new Date(),
          reservationTime: doc.data().reservationTime?.toDate() || new Date(),
          confirmedAt: doc.data().confirmedAt?.toDate(),
          seatedAt: doc.data().seatedAt?.toDate(),
          completedAt: doc.data().completedAt?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as RestaurantReservation));

        // Sort by date (desc) then by time (desc) in memory
        reservationsData.sort((a, b) => {
          const dateA = a.reservationDate.getTime();
          const dateB = b.reservationDate.getTime();
          if (dateA !== dateB) {
            return dateB - dateA; // Descending by date
          }
          // If dates are equal, sort by time descending
          return b.reservationTime.getTime() - a.reservationTime.getTime();
        });

        setReservations(reservationsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching reservations:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    reservations,
    loading,
    error,
    getReservationById,
    createReservation,
    updateReservation,
    updateReservationStatus,
    confirmReservation,
    seatReservation,
    completeReservation,
    cancelReservation,
    deleteReservation,
  };
};
