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
import { PoolAccess } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const usePoolAccess = () => {
  const [accessRecords, setAccessRecords] = useState<PoolAccess[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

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
      const { hotelId: _hotelId, ...dataWithoutHotelId } = accessData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'poolAccess'), {
        ...dataWithoutHotelId,
        checkInTime: Timestamp.fromDate(accessData.checkInTime),
        checkOutTime: accessData.checkOutTime ? Timestamp.fromDate(accessData.checkOutTime) : null,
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

  const updateAccess = async (id: string, accessData: Partial<PoolAccess>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      const { hotelId: _hotelId, ...dataWithoutHotelId } = accessData;
      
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
    return updateAccess(id, { checkOutTime: new Date() });
  };

  const deleteAccess = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'poolAccess', id));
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
  };
};
