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
import { FitnessEquipment } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useFitnessEquipment = () => {
  const [equipment, setEquipment] = useState<FitnessEquipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getEquipmentById = async (id: string): Promise<FitnessEquipment | null> => {
    if (!selectedHotel) return null;
    
    try {
      const equipmentDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessEquipment', id));
      if (equipmentDoc.exists()) {
        return {
          id: equipmentDoc.id,
          ...equipmentDoc.data(),
          hotelId: selectedHotel.id,
          lastMaintenance: equipmentDoc.data().lastMaintenance?.toDate(),
          nextMaintenance: equipmentDoc.data().nextMaintenance?.toDate(),
          createdAt: equipmentDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: equipmentDoc.data().updatedAt?.toDate() || new Date(),
        } as FitnessEquipment;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching equipment:', err);
      return null;
    }
  };

  const createEquipment = async (equipmentData: Omit<FitnessEquipment, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = equipmentData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'fitnessEquipment'), {
        ...dataWithoutHotelId,
        lastMaintenance: equipmentData.lastMaintenance ? Timestamp.fromDate(equipmentData.lastMaintenance) : null,
        nextMaintenance: equipmentData.nextMaintenance ? Timestamp.fromDate(equipmentData.nextMaintenance) : null,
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

  const updateEquipment = async (id: string, equipmentData: Partial<FitnessEquipment>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = equipmentData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      if (equipmentData.lastMaintenance) {
        updateData.lastMaintenance = Timestamp.fromDate(equipmentData.lastMaintenance);
      }
      if (equipmentData.nextMaintenance) {
        updateData.nextMaintenance = Timestamp.fromDate(equipmentData.nextMaintenance);
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessEquipment', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteEquipment = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessEquipment', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setEquipment([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const equipmentRef = collection(db, 'hotels', selectedHotel.id, 'fitnessEquipment');
    const q = query(equipmentRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const equipmentData: FitnessEquipment[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          lastMaintenance: doc.data().lastMaintenance?.toDate(),
          nextMaintenance: doc.data().nextMaintenance?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as FitnessEquipment));

        setEquipment(equipmentData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching equipment:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    equipment,
    loading,
    error,
    getEquipmentById,
    createEquipment,
    updateEquipment,
    deleteEquipment,
  };
};
