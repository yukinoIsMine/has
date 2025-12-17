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
import { UnexpectedIncome } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useUnexpectedIncome = () => {
  const [unexpectedIncome, setUnexpectedIncome] = useState<UnexpectedIncome[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const [dateFilter, setDateFilter] = useState<{ startDate?: Date; endDate?: Date }>({});

  const fetchUnexpectedIncome = (startDate?: Date, endDate?: Date) => {
    setDateFilter({ startDate, endDate });
  };

  const getUnexpectedIncomeById = async (id: string): Promise<UnexpectedIncome | null> => {
    if (!selectedHotel) return null;
    
    try {
      const incomeDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'unexpectedIncome', id));
      if (incomeDoc.exists()) {
        return {
          id: incomeDoc.id,
          ...incomeDoc.data(),
          hotelId: selectedHotel.id,
          date: incomeDoc.data().date?.toDate() || new Date(),
          createdAt: incomeDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: incomeDoc.data().updatedAt?.toDate() || new Date(),
        } as UnexpectedIncome;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching unexpected income:', err);
      return null;
    }
  };

  const createUnexpectedIncome = async (incomeData: Omit<UnexpectedIncome, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = incomeData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'unexpectedIncome'), {
        ...dataWithoutHotelId,
        date: Timestamp.fromDate(incomeData.date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the unexpected income list
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateUnexpectedIncome = async (id: string, incomeData: Partial<UnexpectedIncome>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = incomeData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      // Convert date to Timestamp if present
      if (incomeData.date) {
        updateData.date = Timestamp.fromDate(incomeData.date);
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'unexpectedIncome', id), updateData);
      // Real-time listener will automatically update the unexpected income list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteUnexpectedIncome = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'unexpectedIncome', id));
      // Real-time listener will automatically update the unexpected income list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setUnexpectedIncome([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    // Use subcollection: hotels/{hotelId}/unexpectedIncome
    const incomeRef = collection(db, 'hotels', selectedHotel.id, 'unexpectedIncome');
    // Use createdAt for ordering to avoid index requirement, then sort by date in memory
    const q = query(incomeRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let incomeData: UnexpectedIncome[] = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            hotelId: selectedHotel.id,
            description: data.description || '',
            amount: Number(data.amount) || 0,
            date: data.date?.toDate() || new Date(),
            createdBy: data.createdBy || '',
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
          } as UnexpectedIncome;
        });

        // Sort by date descending in memory
        incomeData.sort((a, b) => b.date.getTime() - a.date.getTime());

        // Filter by date range if provided
        const { startDate, endDate } = dateFilter;
        if (startDate || endDate) {
          incomeData = incomeData.filter(income => {
            const incomeDate = income.date;
            if (startDate && incomeDate < startDate) return false;
            if (endDate && incomeDate > endDate) return false;
            return true;
          });
        }

        setUnexpectedIncome(incomeData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching unexpected income:', err);
        console.error('Error details:', err);
        setLoading(false);
        // Set empty array on error to prevent calculation issues
        setUnexpectedIncome([]);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel, dateFilter]);

  return {
    unexpectedIncome,
    loading,
    error,
    fetchUnexpectedIncome,
    getUnexpectedIncomeById,
    createUnexpectedIncome,
    updateUnexpectedIncome,
    deleteUnexpectedIncome,
  };
};

