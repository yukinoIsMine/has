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
import { Expense } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useExpenses = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const [dateFilter, setDateFilter] = useState<{ startDate?: Date; endDate?: Date }>({});

  const fetchExpenses = (startDate?: Date, endDate?: Date) => {
    setDateFilter({ startDate, endDate });
  };

  const getExpenseById = async (id: string): Promise<Expense | null> => {
    if (!selectedHotel) return null;
    
    try {
      const expenseDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'expenses', id));
      if (expenseDoc.exists()) {
        return {
          id: expenseDoc.id,
          ...expenseDoc.data(),
          hotelId: selectedHotel.id,
          date: expenseDoc.data().date?.toDate() || new Date(),
          createdAt: expenseDoc.data().createdAt?.toDate() || new Date(),
        } as Expense;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching expense:', err);
      return null;
    }
  };

  const createExpense = async (expenseData: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = expenseData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'expenses'), {
        ...dataWithoutHotelId,
        date: Timestamp.fromDate(expenseData.date),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the expenses list
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateExpense = async (id: string, expenseData: Partial<Expense>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = expenseData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      // Convert date to Timestamp if present
      if (expenseData.date) {
        updateData.date = Timestamp.fromDate(expenseData.date);
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'expenses', id), updateData);
      // Real-time listener will automatically update the expenses list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteExpense = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'expenses', id));
      // Real-time listener will automatically update the expenses list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setExpenses([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    // Use subcollection: hotels/{hotelId}/expenses
    const expensesRef = collection(db, 'hotels', selectedHotel.id, 'expenses');
    const q = query(expensesRef, orderBy('date', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let expensesData: Expense[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          date: doc.data().date?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        } as Expense));

        // Filter by date range if provided
        const { startDate, endDate } = dateFilter;
        if (startDate || endDate) {
          expensesData = expensesData.filter(expense => {
            const expenseDate = expense.date;
            if (startDate && expenseDate < startDate) return false;
            if (endDate && expenseDate > endDate) return false;
            return true;
          });
        }

        setExpenses(expensesData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching expenses:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel, dateFilter]);

  return {
    expenses,
    loading,
    error,
    fetchExpenses,
    getExpenseById,
    createExpense,
    updateExpense,
    deleteExpense,
  };
};
