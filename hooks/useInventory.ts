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
  orderBy 
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Product } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useStockAlerts } from './useStockAlerts';

export const useInventory = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { checkAndCreateAutomatedAlerts } = useStockAlerts();

  const fetchProducts = () => {
    // This function is kept for backward compatibility but does nothing
    // Real-time listener in useEffect handles data fetching
  };

  const getProductById = async (id: string): Promise<Product | null> => {
    if (!selectedHotel) return null;
    
    try {
      const productDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'inventory', id));
      if (productDoc.exists()) {
        return {
          id: productDoc.id,
          ...productDoc.data(),
          hotelId: selectedHotel.id,
          createdAt: productDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: productDoc.data().updatedAt?.toDate() || new Date(),
        } as Product;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching product:', err);
      return null;
    }
  };

  const createProduct = async (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = productData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'inventory'), {
        ...dataWithoutHotelId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the products list
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateProduct = async (id: string, productData: Partial<Product>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = productData;
      
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'inventory', id), {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the products list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateStock = async (id: string, quantity: number) => {
    return updateProduct(id, { stock: quantity });
  };

  const deleteProduct = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'inventory', id));
      // Real-time listener will automatically update the products list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setProducts([]);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);

    // Use subcollection: hotels/{hotelId}/inventory
    const productsRef = collection(db, 'hotels', selectedHotel.id, 'inventory');
    const q = query(productsRef, orderBy('name', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const productsData: Product[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as Product));

        setProducts(productsData);
        setLoading(false);
        
        // Check for low stock and create automated alerts (async, don't block render)
        if (productsData.length > 0) {
          // Defer to next tick to avoid blocking render
          Promise.resolve().then(() => {
            checkAndCreateAutomatedAlerts(
              productsData.map(p => ({
                id: p.id,
                name: p.name,
                stock: p.stock,
                lowStockThreshold: p.lowStockThreshold,
              }))
            ).catch(err => {
              console.error('Error checking stock alerts:', err);
            });
          });
        }
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching products:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHotel]);

  return {
    products,
    loading,
    error,
    fetchProducts,
    getProductById,
    createProduct,
    updateProduct,
    updateStock,
    deleteProduct,
  };
};
