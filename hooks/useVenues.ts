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
import { Venue } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useVenues = () => {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getVenueById = async (id: string): Promise<Venue | null> => {
    if (!selectedHotel) return null;
    try {
      const venueDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'venues', id));
      if (venueDoc.exists()) {
        return { id: venueDoc.id, ...venueDoc.data(), hotelId: selectedHotel.id, createdAt: venueDoc.data().createdAt?.toDate() || new Date(), updatedAt: venueDoc.data().updatedAt?.toDate() || new Date() } as Venue;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createVenue = async (data: Omit<Venue, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'venues'), {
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

  const updateVenue = async (id: string, data: Partial<Venue>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'venues', id), {
        ...rest,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteVenue = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'venues', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setVenues([]));
      return;
    }
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });
    const q = query(collection(db, 'hotels', selectedHotel.id, 'venues'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setVenues(snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        hotelId: selectedHotel.id,
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date(),
      } as Venue)));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { venues, loading, error, getVenueById, createVenue, updateVenue, deleteVenue };
};
