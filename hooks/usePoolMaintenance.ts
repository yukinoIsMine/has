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
import { PoolMaintenance } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const usePoolMaintenance = () => {
  const [maintenanceRecords, setMaintenanceRecords] = useState<PoolMaintenance[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getMaintenanceById = async (id: string): Promise<PoolMaintenance | null> => {
    if (!selectedHotel) return null;
    
    try {
      const maintenanceDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'poolMaintenance', id));
      if (maintenanceDoc.exists()) {
        return {
          id: maintenanceDoc.id,
          ...maintenanceDoc.data(),
          hotelId: selectedHotel.id,
          maintenanceDate: maintenanceDoc.data().maintenanceDate?.toDate() || new Date(),
          createdAt: maintenanceDoc.data().createdAt?.toDate() || new Date(),
        } as PoolMaintenance;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching maintenance record:', err);
      return null;
    }
  };

  const createMaintenance = async (maintenanceData: Omit<PoolMaintenance, 'id' | 'createdAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = maintenanceData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'poolMaintenance'), {
        ...dataWithoutHotelId,
        maintenanceDate: Timestamp.fromDate(maintenanceData.maintenanceDate),
        createdAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const getMaintenanceByPool = (poolId: string): PoolMaintenance[] => {
    return maintenanceRecords.filter(m => m.poolId === poolId);
  };

  const deleteMaintenance = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'poolMaintenance', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setMaintenanceRecords([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const maintenanceRef = collection(db, 'hotels', selectedHotel.id, 'poolMaintenance');
    const q = query(maintenanceRef, orderBy('maintenanceDate', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const maintenanceData: PoolMaintenance[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          maintenanceDate: doc.data().maintenanceDate?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        } as PoolMaintenance));

        setMaintenanceRecords(maintenanceData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching maintenance records:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    maintenanceRecords,
    loading,
    error,
    getMaintenanceById,
    createMaintenance,
    getMaintenanceByPool,
    deleteMaintenance,
  };
};
