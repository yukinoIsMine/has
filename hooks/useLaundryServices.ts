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
import { LaundryService, LaundryStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useBookings } from '@/hooks/useBookings';

export const useLaundryServices = () => {
  const [services, setServices] = useState<LaundryService[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { getBookingById, updateBooking } = useBookings();

  const getServiceById = async (id: string): Promise<LaundryService | null> => {
    if (!selectedHotel) return null;
    try {
      const serviceDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'laundryServices', id));
      if (serviceDoc.exists()) {
        const data = serviceDoc.data();
        return {
          id: serviceDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          requestedAt: data.requestedAt?.toDate() || new Date(),
          pickupTime: data.pickupTime?.toDate(),
          estimatedReady: data.estimatedReady?.toDate(),
          readyAt: data.readyAt?.toDate(),
          deliveredAt: data.deliveredAt?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as LaundryService;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createService = async (data: Omit<LaundryService, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      
      // Filter out undefined values (Firestore doesn't accept undefined)
      const cleanData: Record<string, unknown> = {};
      Object.entries(rest).forEach(([key, value]) => {
        if (value !== undefined) {
          cleanData[key] = value;
        }
      });
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'laundryServices'), {
        ...cleanData,
        requestedAt: Timestamp.fromDate(data.requestedAt),
        pickupTime: data.pickupTime ? Timestamp.fromDate(data.pickupTime) : null,
        estimatedReady: data.estimatedReady ? Timestamp.fromDate(data.estimatedReady) : null,
        readyAt: data.readyAt ? Timestamp.fromDate(data.readyAt) : null,
        deliveredAt: data.deliveredAt ? Timestamp.fromDate(data.deliveredAt) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateService = async (id: string, data: Partial<LaundryService>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      
      // Filter out undefined values (Firestore doesn't accept undefined)
      const updateData: Record<string, unknown> = { updatedAt: serverTimestamp() };
      Object.entries(rest).forEach(([key, value]) => {
        if (value !== undefined) {
          updateData[key] = value;
        }
      });
      
      if (data.requestedAt) updateData.requestedAt = Timestamp.fromDate(data.requestedAt);
      if (data.pickupTime !== undefined) updateData.pickupTime = data.pickupTime ? Timestamp.fromDate(data.pickupTime) : null;
      if (data.estimatedReady !== undefined) updateData.estimatedReady = data.estimatedReady ? Timestamp.fromDate(data.estimatedReady) : null;
      if (data.readyAt !== undefined) updateData.readyAt = data.readyAt ? Timestamp.fromDate(data.readyAt) : null;
      if (data.deliveredAt !== undefined) updateData.deliveredAt = data.deliveredAt ? Timestamp.fromDate(data.deliveredAt) : null;
      
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'laundryServices', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateServiceStatus = async (id: string, status: LaundryStatus) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Get the current service to check payment method and bookingId
      const currentService = await getServiceById(id);
      if (!currentService) {
        throw new Error('Service not found');
      }

      const updateData: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };

      // If status is being changed to "delivered"
      if (status === 'delivered') {
        // Check if service was already delivered (to prevent double-counting)
        const wasAlreadyDelivered = currentService.deliveredAt !== undefined && currentService.deliveredAt !== null;
        
        // Set deliveredAt timestamp (only if not already set)
        if (!wasAlreadyDelivered) {
          updateData.deliveredAt = serverTimestamp();
        }

        // If payment method is charge_to_room and bookingId exists, update booking balance
        // Only update if service was NOT already delivered (to prevent double-counting)
        if (currentService.paymentMethod === 'charge_to_room' && currentService.bookingId && !wasAlreadyDelivered) {
          const booking = await getBookingById(currentService.bookingId);
          if (booking) {
            await updateBooking(currentService.bookingId, {
              balance: (booking.balance || 0) + currentService.total,
              totalAmount: (booking.totalAmount || 0) + currentService.total,
            });
          }
        }

        // If payment method is cash or card, mark as paid (only if not already paid)
        if ((currentService.paymentMethod === 'cash' || currentService.paymentMethod === 'card') && !currentService.paid) {
          updateData.paid = true;
        }
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'laundryServices', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteService = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'laundryServices', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setServices([]);
      return;
    }
    setLoading(true);
    setError(null);
    const q = query(collection(db, 'hotels', selectedHotel.id, 'laundryServices'), orderBy('requestedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setServices(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          requestedAt: data.requestedAt?.toDate() || new Date(),
          pickupTime: data.pickupTime?.toDate(),
          estimatedReady: data.estimatedReady?.toDate(),
          readyAt: data.readyAt?.toDate(),
          deliveredAt: data.deliveredAt?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as LaundryService;
      }));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { services, loading, error, getServiceById, createService, updateService, updateServiceStatus, deleteService };
};
