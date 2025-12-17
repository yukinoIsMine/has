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
import { Room, RoomStatus, RoomAmenity, MaintenanceStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useRooms = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const fetchRooms = () => {
    // This function is kept for backward compatibility but does nothing
    // Real-time listener in useEffect handles data fetching
  };

  const getRoomById = async (id: string): Promise<Room | null> => {
    if (!selectedHotel) return null;
    
    try {
      const roomDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'rooms', id));
      if (roomDoc.exists()) {
        return {
          id: roomDoc.id,
          ...roomDoc.data(),
          hotelId: selectedHotel.id,
          createdAt: roomDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: roomDoc.data().updatedAt?.toDate() || new Date(),
          lastInspection: roomDoc.data().lastInspection?.toDate() || undefined,
        } as Room;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching room:', err);
      return null;
    }
  };

  const createRoom = async (roomData: Omit<Room, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Don't include hotelId in the document data since it's in the path
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = roomData;
      
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'rooms'), {
        ...dataWithoutHotelId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the rooms list
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateRoom = async (id: string, roomData: Partial<Room>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // Remove hotelId from update data
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = roomData;
      
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'rooms', id), {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      });
      // Real-time listener will automatically update the rooms list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateRoomStatus = async (id: string, status: RoomStatus) => {
    return updateRoom(id, { status });
  };

  const deleteRoom = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'rooms', id));
      // Real-time listener will automatically update the rooms list
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Update room amenities
  const updateAmenities = async (id: string, amenities: RoomAmenity[]) => {
    return updateRoom(id, { amenities });
  };

  // Update room maintenance status
  const updateMaintenanceStatus = async (id: string, maintenanceStatus: MaintenanceStatus) => {
    return updateRoom(id, { maintenanceStatus });
  };

  useEffect(() => {
    if (!selectedHotel) {
      // Reset rooms when hotel is deselected
      queueMicrotask(() => setRooms([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    // Use subcollection: hotels/{hotelId}/rooms
    const roomsRef = collection(db, 'hotels', selectedHotel.id, 'rooms');
    const q = query(roomsRef, orderBy('number', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const roomsData: Room[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
          lastInspection: doc.data().lastInspection?.toDate() || undefined,
        } as Room));

        setRooms(roomsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching rooms:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    rooms,
    loading,
    error,
    fetchRooms,
    getRoomById,
    createRoom,
    updateRoom,
    updateRoomStatus,
    updateAmenities,
    updateMaintenanceStatus,
    deleteRoom,
  };
};
