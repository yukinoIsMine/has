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
  orderBy,
  where,
  runTransaction,
  Timestamp
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { MaintenanceLog, MaintenanceLogStatus, MaintenanceIssueType } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useMaintenance = () => {
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  // Report a new maintenance issue
  const reportIssue = async (maintenanceData: Omit<MaintenanceLog, 'id' | 'hotelId' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Use transaction to update room maintenance status
      const docRef = await runTransaction(db, async (transaction) => {
        const logRef = doc(collection(db, 'hotels', selectedHotel.id, 'maintenance_logs'));
        
        transaction.set(logRef, {
          ...maintenanceData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Update room maintenance status
        const roomRef = doc(db, 'hotels', selectedHotel.id, 'rooms', maintenanceData.roomId);
        transaction.update(roomRef, {
          maintenanceStatus: maintenanceData.priority === 'urgent' || maintenanceData.priority === 'high' 
            ? 'under_maintenance' 
            : 'needs_attention',
          updatedAt: serverTimestamp(),
        });

        return logRef;
      });

      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Update maintenance status
  const updateMaintenanceStatus = async (
    logId: string,
    status: MaintenanceLogStatus,
    resolutionNotes?: string,
    actualCost?: number
  ) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await runTransaction(db, async (transaction) => {
        const logRef = doc(db, 'hotels', selectedHotel.id, 'maintenance_logs', logId);
        const logDoc = await transaction.get(logRef);

        if (!logDoc.exists()) {
          throw new Error('Maintenance log not found');
        }

        const logData = logDoc.data() as MaintenanceLog;
        const updateData: Record<string, unknown> = {
          status,
          updatedAt: serverTimestamp(),
        };

        if (status === 'in_progress' && logData.status === 'reported') {
          updateData.startedAt = serverTimestamp();
        }

        if (status === 'completed') {
          updateData.completedAt = serverTimestamp();
          if (resolutionNotes) {
            updateData.resolutionNotes = resolutionNotes;
          }
          if (actualCost !== undefined && actualCost > 0) {
            updateData.actualCost = actualCost;

            // Automatically create an expense entry for the maintenance cost
            const issueTypeLabels: Record<MaintenanceIssueType, string> = {
              plumbing: 'Plumbing',
              electrical: 'Electrical',
              hvac: 'HVAC',
              furniture: 'Furniture',
              appliance: 'Appliance',
              other: 'Other',
            };

            const expenseDescription = `Room ${logData.roomNumber} - ${issueTypeLabels[logData.issueType]}: ${logData.description}`;
            const completionDate = new Date(); // Use current date as completion date
            
            const expenseRef = doc(collection(db, 'hotels', selectedHotel.id, 'expenses'));
            transaction.set(expenseRef, {
              category: 'maintenance',
              amount: actualCost,
              description: expenseDescription,
              date: Timestamp.fromDate(completionDate), // Use completion date for the expense
              createdBy: logData.assignedTo || logData.reportedBy || '', // Use assigned staff or reporter
              notes: resolutionNotes || undefined,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          // Update room maintenance status back to ok
          const roomRef = doc(db, 'hotels', selectedHotel.id, 'rooms', logData.roomId);
          
          // Check if there are other pending maintenance issues for this room
          const otherIssuesQuery = query(
            collection(db, 'hotels', selectedHotel.id, 'maintenance_logs'),
            where('roomId', '==', logData.roomId),
            where('status', 'in', ['reported', 'in_progress'])
          );
          
          // For simplicity, just set to ok when this issue is completed
          // In production, you'd want to check if there are other pending issues
          transaction.update(roomRef, {
            maintenanceStatus: 'ok',
            updatedAt: serverTimestamp(),
          });
        }

        transaction.update(logRef, updateData);
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Assign maintenance to staff
  const assignMaintenance = async (logId: string, staffId: string, staffName: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'maintenance_logs', logId), {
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

  // Update estimated cost
  const updateEstimatedCost = async (logId: string, estimatedCost: number) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'maintenance_logs', logId), {
        estimatedCost,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Delete a maintenance log
  const deleteMaintenanceLog = async (logId: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'maintenance_logs', logId));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Get maintenance history for a room
  const getMaintenanceHistory = (roomId: string): MaintenanceLog[] => {
    return maintenanceLogs.filter(log => log.roomId === roomId);
  };

  // Get pending maintenance
  const getPendingMaintenance = (): MaintenanceLog[] => {
    return maintenanceLogs.filter(log => log.status === 'reported' || log.status === 'in_progress');
  };

  // Get urgent maintenance
  const getUrgentMaintenance = (): MaintenanceLog[] => {
    return maintenanceLogs.filter(log => 
      log.priority === 'urgent' && (log.status === 'reported' || log.status === 'in_progress')
    );
  };

  // Real-time listener for all maintenance logs
  useEffect(() => {
    if (!selectedHotel) {
      setMaintenanceLogs([]);
      return;
    }
    
    setLoading(true);
    setError(null);

    const logsRef = collection(db, 'hotels', selectedHotel.id, 'maintenance_logs');
    const q = query(logsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const logsData: MaintenanceLog[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          startedAt: doc.data().startedAt?.toDate(),
          completedAt: doc.data().completedAt?.toDate(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as MaintenanceLog));

        setMaintenanceLogs(logsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching maintenance logs:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    maintenanceLogs,
    loading,
    error,
    reportIssue,
    updateMaintenanceStatus,
    assignMaintenance,
    updateEstimatedCost,
    deleteMaintenanceLog,
    getMaintenanceHistory,
    getPendingMaintenance,
    getUrgentMaintenance,
  };
};


