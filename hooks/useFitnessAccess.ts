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
import { FitnessAccess, PaymentMethod } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useFitnessAccess = () => {
  const [accessRecords, setAccessRecords] = useState<FitnessAccess[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getAccessById = async (id: string): Promise<FitnessAccess | null> => {
    if (!selectedHotel) return null;
    
    try {
      const accessDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessAccess', id));
      if (accessDoc.exists()) {
        return {
          id: accessDoc.id,
          ...accessDoc.data(),
          hotelId: selectedHotel.id,
          checkInTime: accessDoc.data().checkInTime?.toDate() || new Date(),
          checkOutTime: accessDoc.data().checkOutTime?.toDate(),
          createdAt: accessDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: accessDoc.data().updatedAt?.toDate() || new Date(),
        } as FitnessAccess;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching access record:', err);
      return null;
    }
  };

  const createAccess = async (accessData: Omit<FitnessAccess, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = accessData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'fitnessAccess'), {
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

  const updateAccess = async (id: string, accessData: Partial<FitnessAccess>) => {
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

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessAccess', id), updateData);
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
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessAccess', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const processPayment = async (id: string, paymentMethod: PaymentMethod) => {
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

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessAccess', id), updateData);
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

    const accessRef = collection(db, 'hotels', selectedHotel.id, 'fitnessAccess');
    const q = query(accessRef, orderBy('checkInTime', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const accessData: FitnessAccess[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          checkInTime: doc.data().checkInTime?.toDate() || new Date(),
          checkOutTime: doc.data().checkOutTime?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as FitnessAccess));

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
