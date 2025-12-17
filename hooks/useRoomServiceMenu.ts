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
import { RoomServiceMenuItem } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRoomServiceMenu = () => {
  const [menuItems, setMenuItems] = useState<RoomServiceMenuItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getMenuItemById = async (id: string): Promise<RoomServiceMenuItem | null> => {
    if (!selectedHotel) return null;
    
    try {
      const itemDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceMenu', id));
      if (itemDoc.exists()) {
        return {
          id: itemDoc.id,
          ...itemDoc.data(),
          hotelId: selectedHotel.id,
          createdAt: itemDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: itemDoc.data().updatedAt?.toDate() || new Date(),
        } as RoomServiceMenuItem;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching menu item:', err);
      return null;
    }
  };

  const createMenuItem = async (itemData: Omit<RoomServiceMenuItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = itemData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'roomServiceMenu'), {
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

  const updateMenuItem = async (id: string, itemData: Partial<RoomServiceMenuItem>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = itemData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceMenu', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteMenuItem = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceMenu', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setMenuItems([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const menuRef = collection(db, 'hotels', selectedHotel.id, 'roomServiceMenu');
    const q = query(menuRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const itemsData: RoomServiceMenuItem[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as RoomServiceMenuItem));

        setMenuItems(itemsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching menu items:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    menuItems,
    loading,
    error,
    getMenuItemById,
    createMenuItem,
    updateMenuItem,
    deleteMenuItem,
  };
};
