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
import { RoomServiceOrder, RoomServiceOrderStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRoomServiceOrders = () => {
  const [orders, setOrders] = useState<RoomServiceOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getOrderById = async (id: string): Promise<RoomServiceOrder | null> => {
    if (!selectedHotel) return null;
    
    try {
      const orderDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceOrders', id));
      if (orderDoc.exists()) {
        return {
          id: orderDoc.id,
          ...orderDoc.data(),
          hotelId: selectedHotel.id,
          orderedAt: orderDoc.data().orderedAt?.toDate() || new Date(),
          estimatedDelivery: orderDoc.data().estimatedDelivery?.toDate(),
          deliveredAt: orderDoc.data().deliveredAt?.toDate(),
          createdAt: orderDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: orderDoc.data().updatedAt?.toDate() || new Date(),
        } as RoomServiceOrder;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching order:', err);
      return null;
    }
  };

  const createOrder = async (orderData: Omit<RoomServiceOrder, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const { hotelId: _hotelId, ...dataWithoutHotelId } = orderData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'roomServiceOrders'), {
        ...dataWithoutHotelId,
        orderedAt: Timestamp.fromDate(orderData.orderedAt),
        estimatedDelivery: orderData.estimatedDelivery ? Timestamp.fromDate(orderData.estimatedDelivery) : null,
        deliveredAt: orderData.deliveredAt ? Timestamp.fromDate(orderData.deliveredAt) : null,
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

  const updateOrder = async (id: string, orderData: Partial<RoomServiceOrder>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      const { hotelId: _hotelId, ...dataWithoutHotelId } = orderData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      if (orderData.orderedAt) {
        updateData.orderedAt = Timestamp.fromDate(orderData.orderedAt);
      }
      if (orderData.estimatedDelivery !== undefined) {
        updateData.estimatedDelivery = orderData.estimatedDelivery ? Timestamp.fromDate(orderData.estimatedDelivery) : null;
      }
      if (orderData.deliveredAt !== undefined) {
        updateData.deliveredAt = orderData.deliveredAt ? Timestamp.fromDate(orderData.deliveredAt) : null;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceOrders', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateOrderStatus = async (id: string, status: RoomServiceOrderStatus) => {
    return updateOrder(id, { status });
  };

  const deleteOrder = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceOrders', id));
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

    const ordersRef = collection(db, 'hotels', selectedHotel.id, 'roomServiceOrders');
    const q = query(ordersRef, orderBy('orderedAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const ordersData: RoomServiceOrder[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          orderedAt: doc.data().orderedAt?.toDate() || new Date(),
          estimatedDelivery: doc.data().estimatedDelivery?.toDate(),
          deliveredAt: doc.data().deliveredAt?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as RoomServiceOrder));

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
    deleteOrder,
  };
};
