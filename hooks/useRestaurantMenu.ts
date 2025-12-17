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
import { RestaurantMenuItem } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRestaurantMenu = () => {
  const [menuItems, setMenuItems] = useState<RestaurantMenuItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getMenuItemById = async (id: string): Promise<RestaurantMenuItem | null> => {
    if (!selectedHotel) return null;
    
    try {
      const itemDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantMenu', id));
      if (itemDoc.exists()) {
        return {
          id: itemDoc.id,
          ...itemDoc.data(),
          hotelId: selectedHotel.id,
          createdAt: itemDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: itemDoc.data().updatedAt?.toDate() || new Date(),
        } as RestaurantMenuItem;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching menu item:', err);
      return null;
    }
  };

  const createMenuItem = async (itemData: Omit<RestaurantMenuItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = itemData;
      
      // Remove undefined values to avoid Firestore errors
      const cleanData: Record<string, unknown> = {};
      Object.entries(dataWithoutHotelId).forEach(([key, value]) => {
        if (value !== undefined) {
          cleanData[key] = value;
        }
      });
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'restaurantMenu'), {
        ...cleanData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error creating menu item:', err);
      throw err;
    }
  };

  const updateMenuItem = async (id: string, itemData: Partial<RestaurantMenuItem>) => {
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

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantMenu', id), updateData);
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
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantMenu', id));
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

    const menuRef = collection(db, 'hotels', selectedHotel.id, 'restaurantMenu');
    // Use single orderBy to avoid composite index requirement, then sort in memory
    const q = query(menuRef, orderBy('name', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const itemsData: RestaurantMenuItem[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as RestaurantMenuItem));

        // Sort by category first, then name
        itemsData.sort((a, b) => {
          if (a.category !== b.category) {
            return a.category.localeCompare(b.category);
          }
          return a.name.localeCompare(b.name);
        });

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
