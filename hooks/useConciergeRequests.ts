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
import { ConciergeRequest, ConciergeRequestStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useConciergeRequests = () => {
  const [requests, setRequests] = useState<ConciergeRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getRequestById = async (id: string): Promise<ConciergeRequest | null> => {
    if (!selectedHotel) return null;
    try {
      const requestDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'conciergeRequests', id));
      if (requestDoc.exists()) {
        const data = requestDoc.data();
        return {
          id: requestDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          completedAt: data.completedAt?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as ConciergeRequest;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createRequest = async (data: Omit<ConciergeRequest, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      const { hotelId: _hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'conciergeRequests'), {
        ...rest,
        completedAt: data.completedAt ? Timestamp.fromDate(data.completedAt) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateRequest = async (id: string, data: Partial<ConciergeRequest>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      const { hotelId: _hotelId, ...rest } = data;
      const updateData: Record<string, unknown> = { ...rest, updatedAt: serverTimestamp() };
      if (data.completedAt !== undefined) updateData.completedAt = data.completedAt ? Timestamp.fromDate(data.completedAt) : null;
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'conciergeRequests', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateRequestStatus = async (id: string, status: ConciergeRequestStatus) => {
    return updateRequest(id, { status });
  };

  const deleteRequest = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'conciergeRequests', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setRequests([]);
      return;
    }
    setLoading(true);
    setError(null);
    const q = query(collection(db, 'hotels', selectedHotel.id, 'conciergeRequests'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRequests(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          completedAt: data.completedAt?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as ConciergeRequest;
      }));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { requests, loading, error, getRequestById, createRequest, updateRequest, updateRequestStatus, deleteRequest };
};
