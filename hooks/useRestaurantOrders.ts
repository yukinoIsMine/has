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
import { RestaurantOrder, RestaurantOrderStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRestaurantOrders = () => {
  const [orders, setOrders] = useState<RestaurantOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getOrderById = async (id: string): Promise<RestaurantOrder | null> => {
    if (!selectedHotel) return null;
    
    try {
      const orderDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantOrders', id));
      if (orderDoc.exists()) {
        const data = orderDoc.data();
        return {
          id: orderDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          orderedAt: data.orderedAt?.toDate() || new Date(),
          preparedAt: data.preparedAt?.toDate(),
          servedAt: data.servedAt?.toDate(),
          completedAt: data.completedAt?.toDate(),
          paidAt: data.paidAt?.toDate(),
          paid: data.paid === true || data.paid === 'true', // Ensure boolean
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as RestaurantOrder;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching order:', err);
      return null;
    }
  };

  const createOrder = async (orderData: Omit<RestaurantOrder, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = orderData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'restaurantOrders'), {
        ...dataWithoutHotelId,
        orderedAt: Timestamp.fromDate(orderData.orderedAt),
        preparedAt: orderData.preparedAt ? Timestamp.fromDate(orderData.preparedAt) : null,
        servedAt: orderData.servedAt ? Timestamp.fromDate(orderData.servedAt) : null,
        completedAt: orderData.completedAt ? Timestamp.fromDate(orderData.completedAt) : null,
        paidAt: orderData.paidAt ? Timestamp.fromDate(orderData.paidAt) : null,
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

  const updateOrder = async (id: string, orderData: Partial<RestaurantOrder>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = orderData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      if (orderData.orderedAt) {
        updateData.orderedAt = Timestamp.fromDate(orderData.orderedAt);
      }
      if (orderData.preparedAt !== undefined) {
        updateData.preparedAt = orderData.preparedAt ? Timestamp.fromDate(orderData.preparedAt) : null;
      }
      if (orderData.servedAt !== undefined) {
        updateData.servedAt = orderData.servedAt ? Timestamp.fromDate(orderData.servedAt) : null;
      }
      if (orderData.completedAt !== undefined) {
        updateData.completedAt = orderData.completedAt ? Timestamp.fromDate(orderData.completedAt) : null;
      }
      if (orderData.paidAt !== undefined) {
        updateData.paidAt = orderData.paidAt ? Timestamp.fromDate(orderData.paidAt) : null;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantOrders', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateOrderStatus = async (id: string, status: RestaurantOrderStatus) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const currentOrder = await getOrderById(id);
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      const updateData: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };

      // Set appropriate timestamps based on status
      if (status === 'preparing' && !currentOrder.preparedAt) {
        updateData.preparedAt = serverTimestamp();
      }
      if (status === 'ready' && !currentOrder.preparedAt) {
        updateData.preparedAt = serverTimestamp();
      }
      if (status === 'served' && !currentOrder.servedAt) {
        updateData.servedAt = serverTimestamp();
      }
      if (status === 'completed' && !currentOrder.completedAt) {
        updateData.completedAt = serverTimestamp();
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantOrders', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const markOrderAsPaid = async (id: string, paymentMethod: 'cash' | 'card') => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const currentOrder = await getOrderById(id);
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      const updateData: Record<string, unknown> = {
        paid: true, // Explicitly set to boolean true
        paymentMethod,
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // If order is not completed yet, complete it
      if (currentOrder.status !== 'completed') {
        updateData.status = 'completed';
        if (!currentOrder.completedAt) {
          updateData.completedAt = serverTimestamp();
        }
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantOrders', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const completeOrder = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const currentOrder = await getOrderById(id);
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      const updateData: Record<string, unknown> = {
        status: 'completed',
        updatedAt: serverTimestamp(),
      };

      if (!currentOrder.completedAt) {
        updateData.completedAt = serverTimestamp();
      }

      // If already paid, ensure paid flag is set
      if (currentOrder.paid) {
        updateData.paid = true;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantOrders', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteOrder = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'restaurantOrders', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setOrders([]);
      return;
    }
    
    setLoading(true);
    setError(null);

    const ordersRef = collection(db, 'hotels', selectedHotel.id, 'restaurantOrders');
    const q = query(ordersRef, orderBy('orderedAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const ordersData: RestaurantOrder[] = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            hotelId: selectedHotel.id,
            orderedAt: data.orderedAt?.toDate() || new Date(),
            preparedAt: data.preparedAt?.toDate(),
            servedAt: data.servedAt?.toDate(),
            completedAt: data.completedAt?.toDate(),
            paidAt: data.paidAt?.toDate(),
            paid: data.paid === true || data.paid === 'true', // Ensure boolean
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
          } as RestaurantOrder;
        });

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
  }, [selectedHotel]);

  return {
    orders,
    loading,
    error,
    getOrderById,
    createOrder,
    updateOrder,
    updateOrderStatus,
    markOrderAsPaid,
    completeOrder,
    deleteOrder,
  };
};
