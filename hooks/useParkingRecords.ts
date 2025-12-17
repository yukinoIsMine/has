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
import { ParkingRecord } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useParkingRecords = () => {
  const [records, setRecords] = useState<ParkingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getRecordById = async (id: string): Promise<ParkingRecord | null> => {
    if (!selectedHotel) return null;
    try {
      const recordDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'parkingRecords', id));
      if (recordDoc.exists()) {
        const data = recordDoc.data();
        return {
          id: recordDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          entryTime: data.entryTime?.toDate() || new Date(),
          exitTime: data.exitTime?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as ParkingRecord;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return null;
    }
  };

  const createRecord = async (data: Omit<ParkingRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'parkingRecords'), {
        ...rest,
        entryTime: Timestamp.fromDate(data.entryTime),
        exitTime: data.exitTime ? Timestamp.fromDate(data.exitTime) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const updateRecord = async (id: string, data: Partial<ParkingRecord>) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...rest } = data;
      const updateData: Record<string, unknown> = { ...rest, updatedAt: serverTimestamp() };
      if (data.entryTime) updateData.entryTime = Timestamp.fromDate(data.entryTime);
      if (data.exitTime !== undefined) updateData.exitTime = data.exitTime ? Timestamp.fromDate(data.exitTime) : null;
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'parkingRecords', id), updateData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  const deleteRecord = async (id: string) => {
    if (!selectedHotel) throw new Error('No hotel selected');
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'parkingRecords', id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      throw err;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setRecords([]));
      return;
    }
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });
    const q = query(collection(db, 'hotels', selectedHotel.id, 'parkingRecords'), orderBy('entryTime', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRecords(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          entryTime: data.entryTime?.toDate() || new Date(),
          exitTime: data.exitTime?.toDate(),
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as ParkingRecord;
      }));
      setLoading(false);
    }, (err) => {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
    });
    return () => unsubscribe();
  }, [selectedHotel]);

  return { records, loading, error, getRecordById, createRecord, updateRecord, deleteRecord };
};
