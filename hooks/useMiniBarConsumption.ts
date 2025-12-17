import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  orderBy
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { MiniBarConsumption } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useMiniBarConsumption = () => {
  const [consumptions, setConsumptions] = useState<MiniBarConsumption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setConsumptions([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const consumptionRef = collection(db, 'hotels', selectedHotel.id, 'minibar_consumption');
    const q = query(consumptionRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const consumptionData: MiniBarConsumption[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        } as MiniBarConsumption));

        setConsumptions(consumptionData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching mini-bar consumption:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    consumptions,
    loading,
    error,
  };
};
