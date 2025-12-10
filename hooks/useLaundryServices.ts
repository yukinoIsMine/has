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

export const useLaundryServices = () => {
  const [services, setServices] = useState<LaundryService[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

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
      const { hotelId: _hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'laundryServices'), {
        ...rest,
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
      const { hotelId: _hotelId, ...rest } = data;
      const updateData: Record<string, unknown> = { ...rest, updatedAt: serverTimestamp() };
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
    return updateService(id, { status });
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
