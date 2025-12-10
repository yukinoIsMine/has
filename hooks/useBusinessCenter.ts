import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  doc, 
  getDoc, 
  addDoc, 
  deleteDoc, 
  serverTimestamp,
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { BusinessCenterUsage } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useBusinessCenter = () => {
  const [usageRecords, setUsageRecords] = useState<BusinessCenterUsage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getUsageById = async (id: string): Promise<BusinessCenterUsage | null> => {
    if (!selectedHotel) return null;
    try {
      const usageDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'businessCenterUsage', id));
      if (usageDoc.exists()) {
        const data = usageDoc.data();
        return {
          id: usageDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          usageDate: data.usageDate?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
        } as BusinessCenterUsage;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createUsage = async (data: Omit<BusinessCenterUsage, 'id' | 'createdAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      const { hotelId: _hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'businessCenterUsage'), {
        ...rest,
        usageDate: Timestamp.fromDate(data.usageDate),
        createdAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteUsage = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'businessCenterUsage', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setUsageRecords([]);
      return;
    }
    setLoading(true);
    setError(null);
    const q = query(collection(db, 'hotels', selectedHotel.id, 'businessCenterUsage'), orderBy('usageDate', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setUsageRecords(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          usageDate: data.usageDate?.toDate() || new Date(),
          createdAt: data.createdAt?.toDate() || new Date(),
        } as BusinessCenterUsage;
      }));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { usageRecords, loading, error, getUsageById, createUsage, deleteUsage };
};
