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
  deleteField,
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { ParkingSpace } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useParkingSpaces = () => {
  const [spaces, setSpaces] = useState<ParkingSpace[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getSpaceById = async (id: string): Promise<ParkingSpace | null> => {
    if (!selectedHotel) return null;
    try {
      const spaceDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'parkingSpaces', id));
      if (spaceDoc.exists()) {
        return { id: spaceDoc.id, ...spaceDoc.data(), hotelId: selectedHotel.id, createdAt: spaceDoc.data().createdAt?.toDate() || new Date(), updatedAt: spaceDoc.data().updatedAt?.toDate() || new Date() } as ParkingSpace;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createSpace = async (data: Omit<ParkingSpace, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'parkingSpaces'), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateSpace = async (id: string, data: Partial<ParkingSpace>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, currentVehicleId, ...rest } = data;
      const updateData: Record<string, unknown> = {
        ...rest,
        updatedAt: serverTimestamp(),
      };
      
      // Use deleteField to remove currentVehicleId if it's undefined
      if (currentVehicleId === undefined) {
        updateData.currentVehicleId = deleteField();
      } else if (currentVehicleId !== null) {
        updateData.currentVehicleId = currentVehicleId;
      }
      
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'parkingSpaces', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteSpace = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'parkingSpaces', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setSpaces([]));
      return;
    }
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });
    const q = query(collection(db, 'hotels', selectedHotel.id, 'parkingSpaces'), orderBy('spaceNumber', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setSpaces(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        hotelId: selectedHotel.id,
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      } as ParkingSpace)));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { spaces, loading, error, getSpaceById, createSpace, updateSpace, deleteSpace };
};
