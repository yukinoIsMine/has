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
import { PoolAccess, PaymentMethod } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useBookings } from './useBookings';
import { usePools } from './usePools';

export const usePoolAccess = () => {
  const [accessRecords, setAccessRecords] = useState<PoolAccess[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { getBookingById, updateBooking } = useBookings();
  const { getPoolById, updatePool } = usePools();

  const getAccessById = async (id: string): Promise<PoolAccess | null> => {
    if (!selectedHotel) return null;
    
    try {
      const accessDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'poolAccess', id));
      if (accessDoc.exists()) {
        return {
          id: accessDoc.id,
          ...accessDoc.data(),
          hotelId: selectedHotel.id,
          checkInTime: accessDoc.data().checkInTime?.toDate() || new Date(),
          checkOutTime: accessDoc.data().checkOutTime?.toDate(),
          createdAt: accessDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: accessDoc.data().updatedAt?.toDate() || new Date(),
        } as PoolAccess;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching access record:', err);
      return null;
    }
  };

  const createAccess = async (accessData: Omit<PoolAccess, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = accessData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'poolAccess'), {
        ...dataWithoutHotelId,
        checkInTime: Timestamp.fromDate(accessData.checkInTime),
        checkOutTime: accessData.checkOutTime ? Timestamp.fromDate(accessData.checkOutTime) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Update pool occupancy (increment by numberOfGuests)
      if (accessData.poolId) {
        const pool = await getPoolById(accessData.poolId);
        if (pool) {
          const newOccupancy = (pool.currentOccupancy || 0) + (accessData.numberOfGuests || 0);
          await updatePool(accessData.poolId, {
            currentOccupancy: Math.min(newOccupancy, pool.capacity), // Don't exceed capacity
          });
        }
      }

      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateAccess = async (id: string, accessData: Partial<PoolAccess>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = accessData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      if (accessData.checkInTime) {
        updateData.checkInTime = Timestamp.fromDate(accessData.checkInTime);
      }
      if (accessData.checkOutTime !== undefined) {
        updateData.checkOutTime = accessData.checkOutTime ? Timestamp.fromDate(accessData.checkOutTime) : null;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'poolAccess', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const checkOut = async (id: string) => {
    // Get the access record to find pool and numberOfGuests
    const access = await getAccessById(id);
    if (!access) {
      throw new Error('Access record not found');
    }

    // Update access with checkOutTime
    await updateAccess(id, { checkOutTime: new Date() });

    // Update pool occupancy (decrement by numberOfGuests)
    if (access.poolId) {
      const pool = await getPoolById(access.poolId);
      if (pool) {
        const newOccupancy = Math.max(0, (pool.currentOccupancy || 0) - (access.numberOfGuests || 0));
        await updatePool(access.poolId, {
          currentOccupancy: newOccupancy,
        });
      }
    }
  };

  const deleteAccess = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // Get the access record before deleting to update pool occupancy
      const access = await getAccessById(id);
      
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'poolAccess', id));

      // Update pool occupancy if access was active (no checkOutTime)
      if (access && !access.checkOutTime && access.poolId) {
        const pool = await getPoolById(access.poolId);
        if (pool) {
          const newOccupancy = Math.max(0, (pool.currentOccupancy || 0) - (access.numberOfGuests || 0));
          await updatePool(access.poolId, {
            currentOccupancy: newOccupancy,
          });
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const processPayment = async (id: string, paymentMethod: PaymentMethod, bookingId?: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Get the current access record
      const currentAccess = await getAccessById(id);
      if (!currentAccess) {
        throw new Error('Access record not found');
      }

      // Check if already paid
      if (currentAccess.paid) {
        throw new Error('Payment already processed');
      }

      const updateData: Record<string, unknown> = {
        paymentMethod,
        paid: true,
        updatedAt: serverTimestamp(),
      };

      // If charging to room and bookingId provided, update booking balance
      if (paymentMethod === 'charge_to_room' && bookingId) {
        const booking = await getBookingById(bookingId);
        if (booking) {
          const price = currentAccess.price || 0;
          await updateBooking(bookingId, {
            balance: (booking.balance || 0) + price,
            totalAmount: (booking.totalAmount || 0) + price,
          });
          // Also update the access record with the bookingId if not already set
          if (!currentAccess.bookingId) {
            updateData.bookingId = bookingId;
          }
        } else {
          throw new Error('Booking not found');
        }
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'poolAccess', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setAccessRecords([]);
      return;
    }
    
    setLoading(true);
    setError(null);

    const accessRef = collection(db, 'hotels', selectedHotel.id, 'poolAccess');
    const q = query(accessRef, orderBy('checkInTime', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const accessData: PoolAccess[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          checkInTime: doc.data().checkInTime?.toDate() || new Date(),
          checkOutTime: doc.data().checkOutTime?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as PoolAccess));

        setAccessRecords(accessData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching access records:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    accessRecords,
    loading,
    error,
    getAccessById,
    createAccess,
    updateAccess,
    checkOut,
    deleteAccess,
    processPayment,
  };
};
