import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  doc, 
  deleteDoc,
  serverTimestamp,
  orderBy,
  runTransaction,
  Timestamp
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { RoomInspection } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useInspections = () => {
  const [inspections, setInspections] = useState<RoomInspection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  // Create a new room inspection
  const createInspection = async (
    inspectionData: Omit<RoomInspection, 'id' | 'hotelId' | 'createdAt'>,
    autoCreateHousekeepingTask?: boolean
  ) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const docRef = await runTransaction(db, async (transaction) => {
        const inspectionRef = doc(collection(db, 'hotels', selectedHotel.id, 'room_inspections'));
        
        // Convert inspectionDate to Timestamp if it's a Date object
        const inspectionDate = inspectionData.inspectionDate instanceof Date
          ? Timestamp.fromDate(inspectionData.inspectionDate)
          : inspectionData.inspectionDate;
        
        transaction.set(inspectionRef, {
          ...inspectionData,
          inspectionDate,
          createdAt: serverTimestamp(),
        });

        // Update room's last inspection date
        const roomRef = doc(db, 'hotels', selectedHotel.id, 'rooms', inspectionData.roomId);
        transaction.update(roomRef, {
          lastInspection: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // If inspection failed and autoCreateHousekeepingTask is true, create a housekeeping task
        if (inspectionData.overallStatus === 'fail' && autoCreateHousekeepingTask) {
          const taskRef = doc(collection(db, 'hotels', selectedHotel.id, 'housekeeping_tasks'));
          transaction.set(taskRef, {
            roomId: inspectionData.roomId,
            roomNumber: inspectionData.roomNumber,
            taskType: 'daily_cleaning',
            status: 'pending',
            scheduledDate: new Date(),
            notes: `Re-clean required. Inspection failed: ${inspectionData.issues?.join(', ') || 'See inspection notes'}`,
            createdBy: inspectionData.inspectorId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        return inspectionRef;
      });

      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Delete an inspection
  const deleteInspection = async (inspectionId: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'room_inspections', inspectionId));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Get inspection history for a room
  const getInspectionHistory = (roomId: string): RoomInspection[] => {
    return inspections.filter(inspection => inspection.roomId === roomId);
  };

  // Get failed inspections
  const getFailedInspections = (): RoomInspection[] => {
    return inspections.filter(inspection => inspection.overallStatus === 'fail');
  };

  // Get recent inspections (last 7 days)
  const getRecentInspections = (): RoomInspection[] => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    return inspections.filter(inspection => 
      new Date(inspection.inspectionDate) >= sevenDaysAgo
    );
  };

  // Get inspections by inspector
  const getInspectionsByInspector = (inspectorId: string): RoomInspection[] => {
    return inspections.filter(inspection => inspection.inspectorId === inspectorId);
  };

  // Calculate pass rate for a room
  const getRoomPassRate = (roomId: string): number => {
    const roomInspections = getInspectionHistory(roomId);
    if (roomInspections.length === 0) return 0;
    
    const passedInspections = roomInspections.filter(i => i.overallStatus === 'pass').length;
    return (passedInspections / roomInspections.length) * 100;
  };

  // Calculate overall pass rate
  const getOverallPassRate = (): number => {
    if (inspections.length === 0) return 0;
    
    const passedInspections = inspections.filter(i => i.overallStatus === 'pass').length;
    return (passedInspections / inspections.length) * 100;
  };

  // Real-time listener for all inspections
  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setInspections([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const inspectionsRef = collection(db, 'hotels', selectedHotel.id, 'room_inspections');
    const q = query(inspectionsRef, orderBy('inspectionDate', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const inspectionsData: RoomInspection[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          inspectionDate: doc.data().inspectionDate?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        } as RoomInspection));

        setInspections(inspectionsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching inspections:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    inspections,
    loading,
    error,
    createInspection,
    deleteInspection,
    getInspectionHistory,
    getFailedInspections,
    getRecentInspections,
    getInspectionsByInspector,
    getRoomPassRate,
    getOverallPassRate,
  };
};


