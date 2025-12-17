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
import { SpaTreatment } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useSpaTreatments = () => {
  const [treatments, setTreatments] = useState<SpaTreatment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getTreatmentById = async (id: string): Promise<SpaTreatment | null> => {
    if (!selectedHotel) return null;
    try {
      const treatmentDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'spaTreatments', id));
      if (treatmentDoc.exists()) {
        return { id: treatmentDoc.id, ...treatmentDoc.data(), hotelId: selectedHotel.id, createdAt: treatmentDoc.data().createdAt?.toDate() || new Date(), updatedAt: treatmentDoc.data().updatedAt?.toDate() || new Date() } as SpaTreatment;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createTreatment = async (data: Omit<SpaTreatment, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'spaTreatments'), {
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

  const updateTreatment = async (id: string, data: Partial<SpaTreatment>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'spaTreatments', id), {
        ...rest,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteTreatment = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'spaTreatments', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setTreatments([]));
      return;
    }
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });
    const q = query(collection(db, 'hotels', selectedHotel.id, 'spaTreatments'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTreatments(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        hotelId: selectedHotel.id,
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      } as SpaTreatment)));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { treatments, loading, error, getTreatmentById, createTreatment, updateTreatment, deleteTreatment };
};
