import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, getDoc, addDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Hotel } from '@/types';
import { useAuthStore } from '@/stores/authStore';

export const useHotels = () => {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuthStore();

  const fetchHotels = () => {
    // This function is kept for backward compatibility but does nothing
    // Real-time listener in useEffect handles data fetching
  };

  const getHotelById = async (id: string): Promise<Hotel | null> => {
    try {
      const hotelDoc = await getDoc(doc(db, 'hotels', id));
      if (hotelDoc.exists()) {
        return {
          id: hotelDoc.id,
          ...hotelDoc.data(),
          createdAt: hotelDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: hotelDoc.data().updatedAt?.toDate() || new Date(),
        } as Hotel;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching hotel:', err);
      return null;
    }
  };

  const createHotel = async (hotelData: Omit<Hotel, 'id' | 'createdAt' | 'updatedAt'>) => {
    setError(null);
    try {
      const docRef = await addDoc(collection(db, 'hotels'), {
        ...hotelData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the hotels list
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateHotel = async (id: string, hotelData: Partial<Hotel>) => {
    setError(null);
    try {
      await updateDoc(doc(db, 'hotels', id), {
        ...hotelData,
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the hotels list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteHotel = async (id: string) => {
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', id));
      // Real-time listener will automatically update the hotels list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!user) {
      queueMicrotask(() => setHotels([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    // Super Admin: Get ALL hotels with real-time listener
    if (user.role === 'super_admin') {
      const hotelsRef = collection(db, 'hotels');
      const q = query(hotelsRef);

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const hotelsData: Hotel[] = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
            updatedAt: doc.data().updatedAt?.toDate() || new Date(),
          } as Hotel));
          setHotels(hotelsData);
          setLoading(false);
        },
        (err) => {
          const errorMessage = err instanceof Error ? err.message : 'An error occurred';
          setError(errorMessage);
          console.error('Error fetching hotels:', err);
          setLoading(false);
        }
      );

      return () => unsubscribe();
    }
    
    // Manager/Reception/Staff: Get ONLY their assigned hotel with real-time listener
    if (user.hotelId) {
      const hotelDocRef = doc(db, 'hotels', user.hotelId);

      const unsubscribe = onSnapshot(
        hotelDocRef,
        (docSnapshot) => {
          if (docSnapshot.exists()) {
            const hotel: Hotel = {
              id: docSnapshot.id,
              ...docSnapshot.data(),
              createdAt: docSnapshot.data().createdAt?.toDate() || new Date(),
              updatedAt: docSnapshot.data().updatedAt?.toDate() || new Date(),
            } as Hotel;
            setHotels([hotel]); // Only one hotel
          } else {
            setHotels([]);
          }
          setLoading(false);
        },
        (err) => {
          const errorMessage = err instanceof Error ? err.message : 'An error occurred';
          setError(errorMessage);
          console.error('Error fetching hotel:', err);
          setLoading(false);
        }
      );

      return () => unsubscribe();
    }

    // No hotel access
    queueMicrotask(() => {
      setHotels([]);
      setLoading(false);
    });
  }, [user]);

  return {
    hotels,
    loading,
    error,
    fetchHotels,
    getHotelById,
    createHotel,
    updateHotel,
    deleteHotel,
  };
};
