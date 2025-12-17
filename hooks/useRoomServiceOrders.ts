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
import { useBookings } from './useBookings';

export const useRoomServiceOrders = () => {
  const [orders, setOrders] = useState<RoomServiceOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { updateBooking, getBookingById } = useBookings();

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
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = orderData;
      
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
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = orderData;
      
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

  const updateOrderStatus = async (id: string, status: RoomServiceOrderStatus, deliveredBy?: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Get the current order to check payment method and bookingId
      const currentOrder = await getOrderById(id);
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      const updateData: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };

      // If status is being changed to "delivered"
      if (status === 'delivered') {
        // Check if order was already delivered (to prevent double-counting)
        const wasAlreadyDelivered = currentOrder.deliveredAt !== undefined && currentOrder.deliveredAt !== null;
        
        // Set deliveredAt timestamp (only if not already set)
        if (!wasAlreadyDelivered) {
          updateData.deliveredAt = serverTimestamp();
        }
        
        // Set deliveredBy if provided (only if not already set)
        if (deliveredBy && !currentOrder.deliveredBy) {
          updateData.deliveredBy = deliveredBy;
        }

        // If payment method is charge_to_room and bookingId exists, update booking balance
        // Only update if order was NOT already delivered (to prevent double-counting)
        if (currentOrder.paymentMethod === 'charge_to_room' && currentOrder.bookingId && !wasAlreadyDelivered) {
          const booking = await getBookingById(currentOrder.bookingId);
          if (booking) {
            await updateBooking(currentOrder.bookingId, {
              balance: (booking.balance || 0) + currentOrder.total,
              totalAmount: (booking.totalAmount || 0) + currentOrder.total,
            });
          }
        }

        // If payment method is cash or card, mark as paid (only if not already paid)
        if ((currentOrder.paymentMethod === 'cash' || currentOrder.paymentMethod === 'card') && !currentOrder.paid) {
          updateData.paid = true;
        }
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'roomServiceOrders', id), updateData);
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
