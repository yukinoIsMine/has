import { useState, useEffect, useMemo, startTransition } from 'react';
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
  runTransaction
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Order, OrderStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const [dateFilter, setDateFilter] = useState<{ startDate?: Date; endDate?: Date }>({});

  const fetchOrders = (startDate?: Date, endDate?: Date) => {
    setDateFilter({ startDate, endDate });
  };

  // Memoize dateFilter values to prevent unnecessary re-renders
  const startDate = useMemo(() => dateFilter.startDate, [dateFilter.startDate]);
  const endDate = useMemo(() => dateFilter.endDate, [dateFilter.endDate]);

  const getOrderById = async (id: string): Promise<Order | null> => {
    if (!selectedHotel) return null;
    
    try {
      const orderDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'orders', id));
      if (orderDoc.exists()) {
        return {
          id: orderDoc.id,
          ...orderDoc.data(),
          hotelId: selectedHotel.id,
          createdAt: orderDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: orderDoc.data().updatedAt?.toDate() || new Date(),
        } as Order;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching order:', err);
      return null;
    }
  };

  const createOrder = async (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = orderData;
      
      let orderId: string;
      
      // Use transaction to atomically create order and reduce inventory stock
      await runTransaction(db, async (transaction) => {
        // FIRST: Read all inventory documents to validate stock (all reads must happen before writes)
        const inventoryDataMap = new Map();
        for (const item of orderData.items) {
          const inventoryRef = doc(db, 'hotels', selectedHotel.id, 'inventory', item.productId);
          const inventoryDoc = await transaction.get(inventoryRef);
          
          if (!inventoryDoc.exists()) {
            throw new Error(`Product ${item.name} not found in inventory`);
          }

          const inventoryData = inventoryDoc.data();
          const currentStock = inventoryData.stock || 0;
          
          if (currentStock < item.quantity) {
            throw new Error(
              `Insufficient stock for ${item.name}. Available: ${currentStock}, Requested: ${item.quantity}`
            );
          }

          inventoryDataMap.set(item.productId, {
            item,
            inventoryRef,
            currentStock,
          });
        }

        // THEN: Create the order document
        const ordersRef = collection(db, 'hotels', selectedHotel.id, 'orders');
        const orderRef = doc(ordersRef);
        orderId = orderRef.id;
        
        transaction.set(orderRef, {
          ...dataWithoutHotelId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Update inventory stock for each product
        for (const { item, inventoryRef, currentStock } of inventoryDataMap.values()) {
          transaction.update(inventoryRef, {
            stock: currentStock - item.quantity,
            updatedAt: serverTimestamp(),
          });
        }
      });
      
      // Real-time listener will automatically update the orders list
      return orderId!;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateOrder = async (id: string, orderData: Partial<Order>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = orderData;
      
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'orders', id), {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the orders list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateOrderStatus = async (id: string, status: OrderStatus) => {
    return updateOrder(id, { status });
  };

  const deleteOrder = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'orders', id));
      // Real-time listener will automatically update the orders list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      // Reset orders when hotel is deselected
      startTransition(() => {
        setOrders([]);
        setLoading(false);
      });
      return;
    }
    
    startTransition(() => {
      setLoading(true);
      setError(null);
    });

    // Use subcollection: hotels/{hotelId}/orders
    const ordersRef = collection(db, 'hotels', selectedHotel.id, 'orders');
    const q = query(ordersRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let ordersData: Order[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as Order));

        // Filter by date range if provided
        if (startDate || endDate) {
          ordersData = ordersData.filter(order => {
            const orderDate = order.createdAt;
            if (!(orderDate instanceof Date)) return true; // Skip invalid dates
            if (startDate && orderDate < startDate) return false;
            if (endDate && orderDate > endDate) return false;
            return true;
          });
        }

        setOrders(ordersData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching orders:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel, startDate, endDate]);

  return {
    orders,
    loading,
    error,
    fetchOrders,
    getOrderById,
    createOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder,
  };
};
