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
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { RestaurantTable } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRestaurantTables = () => {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getTableById = async (id: string): Promise<RestaurantTable | null> => {
    if (!selectedHotel) return null;
    
    try {
      const tableDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantTables', id));
      if (tableDoc.exists()) {
        return {
          id: tableDoc.id,
          ...tableDoc.data(),
          hotelId: selectedHotel.id,
          createdAt: tableDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: tableDoc.data().updatedAt?.toDate() || new Date(),
        } as RestaurantTable;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching table:', err);
      return null;
    }
  };

  const createTable = async (tableData: Omit<RestaurantTable, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = tableData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'restaurantTables'), {
        ...dataWithoutHotelId,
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

  const updateTable = async (id: string, tableData: Partial<RestaurantTable>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = tableData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantTables', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteTable = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantTables', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setTables([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const tablesRef = collection(db, 'hotels', selectedHotel.id, 'restaurantTables');
    const q = query(tablesRef, orderBy('tableNumber', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const tablesData: RestaurantTable[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as RestaurantTable));

        setTables(tablesData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching tables:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    tables,
    loading,
    error,
    getTableById,
    createTable,
    updateTable,
    deleteTable,
  };
};
