import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { HousekeepingTask, HousekeepingTaskStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useHousekeeping = () => {
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  // Create a new housekeeping task
  const createTask = async (taskData: Omit<HousekeepingTask, 'id' | 'hotelId' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'housekeeping_tasks'), {
        ...taskData,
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

  // Assign task to a staff member
  const assignTask = async (taskId: string, staffId: string, staffName: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'housekeeping_tasks', taskId), {
        assignedTo: staffId,
        assignedToName: staffName,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Update task status
  const updateTaskStatus = async (
    taskId: string, 
    status: HousekeepingTaskStatus,
    completedBy?: string,
    notes?: string
  ) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      const updateData: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };

      if (status === 'in_progress' && !notes) {
        updateData.startedAt = serverTimestamp();
      }

      if (status === 'completed') {
        updateData.completedAt = serverTimestamp();
        if (completedBy) {
          updateData.completedBy = completedBy;
        }
      }

      if (notes) {
        updateData.notes = notes;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'housekeeping_tasks', taskId), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Delete a task
  const deleteTask = async (taskId: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'housekeeping_tasks', taskId));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Get tasks by room
  const getTasksByRoom = (roomId: string): HousekeepingTask[] => {
    return tasks.filter(task => task.roomId === roomId);
  };

  // Get tasks by staff
  const getTasksByStaff = (staffId: string): HousekeepingTask[] => {
    return tasks.filter(task => task.assignedTo === staffId);
  };

  // Get pending tasks
  const getPendingTasks = (): HousekeepingTask[] => {
    return tasks.filter(task => task.status === 'pending');
  };

  // Get tasks for today
  const getTodayTasks = (): HousekeepingTask[] => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return tasks.filter(task => {
      const taskDate = new Date(task.scheduledDate);
      return taskDate >= today && taskDate < tomorrow;
    });
  };

  // Real-time listener for all tasks
  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setTasks([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const tasksRef = collection(db, 'hotels', selectedHotel.id, 'housekeeping_tasks');
    const q = query(tasksRef, orderBy('scheduledDate', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const tasksData: HousekeepingTask[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          scheduledDate: doc.data().scheduledDate?.toDate() || new Date(),
          startedAt: doc.data().startedAt?.toDate(),
          completedAt: doc.data().completedAt?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as HousekeepingTask));

        setTasks(tasksData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching housekeeping tasks:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    tasks,
    loading,
    error,
    createTask,
    assignTask,
    updateTaskStatus,
    deleteTask,
    getTasksByRoom,
    getTasksByStaff,
    getPendingTasks,
    getTodayTasks,
  };
};


