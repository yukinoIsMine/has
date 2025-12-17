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
  getDocs,
  limit
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { PurchaseRequisition, ProcurementStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';

// Generate PR number: PR-{hotelId}-{year}-{sequence}
const generatePRNumber = async (hotelId: string): Promise<string> => {
  const year = new Date().getFullYear();
  const prefix = `PR-${hotelId.substring(0, 3).toUpperCase()}-${year}`;
  
  const requisitionsRef = collection(db, 'hotels', hotelId, 'procurement_requisitions');
  const q = query(
    requisitionsRef,
    orderBy('prNumber', 'desc'),
    limit(1)
  );
  
  const snapshot = await getDocs(q);
  let sequence = 1;
  
  if (!snapshot.empty) {
    const lastPR = snapshot.docs[0].data().prNumber as string;
    const lastSequence = parseInt(lastPR.split('-').pop() || '0');
    if (lastPR.startsWith(prefix)) {
      sequence = lastSequence + 1;
    }
  }
  
  return `${prefix}-${sequence.toString().padStart(4, '0')}`;
};

export const usePurchaseRequisitions = () => {
  const [requisitions, setRequisitions] = useState<PurchaseRequisition[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();

  const createRequisition = async (
    requisitionData: Omit<PurchaseRequisition, 'id' | 'prNumber' | 'status' | 'createdAt' | 'updatedAt' | 'createdBy' | 'hotelId'>
  ) => {
    if (!selectedHotel || !user) {
      throw new Error('No hotel selected or user not authenticated');
    }

    setError(null);
    try {
      const prNumber = await generatePRNumber(selectedHotel.id);
      const totalEstimatedCost = requisitionData.items.reduce(
        (sum, item) => sum + (item.estimatedCost || item.lastOrderPrice || 0) * item.quantity,
        0
      );

      const docRef = await addDoc(
        collection(db, 'hotels', selectedHotel.id, 'procurement_requisitions'),
        {
          ...requisitionData,
          prNumber,
          hotelId: selectedHotel.id,
          status: 'draft' as ProcurementStatus,
          totalEstimatedCost,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }
      );
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const updateRequisition = async (id: string, requisitionData: Partial<PurchaseRequisition>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      const updateData: Record<string, unknown> = {
        ...requisitionData,
        updatedAt: serverTimestamp(),
      };

      // Recalculate total if items changed
      if (requisitionData.items) {
        updateData.totalEstimatedCost = requisitionData.items.reduce(
          (sum, item) => sum + (item.estimatedCost || item.lastOrderPrice || 0) * item.quantity,
          0
        );
      }

      await updateDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_requisitions', id),
        updateData
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const submitRequisition = async (id: string) => {
    return updateRequisition(id, { status: 'pending' as ProcurementStatus });
  };

  const approveRequisition = async (id: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    return updateRequisition(id, {
      status: 'approved' as ProcurementStatus,
      approvedBy: user.uid,
      approvedAt: new Date(),
    });
  };

  const rejectRequisition = async (id: string, reason: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    return updateRequisition(id, {
      status: 'rejected' as ProcurementStatus,
      rejectedBy: user.uid,
      rejectedReason: reason,
      rejectedAt: new Date(),
    });
  };

  const deleteRequisition = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_requisitions', id)
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const getRequisitionById = async (id: string): Promise<PurchaseRequisition | null> => {
    if (!selectedHotel) return null;
    
    try {
      const requisitionDoc = await getDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_requisitions', id)
      );
      if (requisitionDoc.exists()) {
        const data = requisitionDoc.data();
        return {
          id: requisitionDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          approvedAt: data.approvedAt?.toDate(),
          rejectedAt: data.rejectedAt?.toDate(),
        } as PurchaseRequisition;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching requisition:', err);
      return null;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setRequisitions([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const requisitionsRef = collection(db, 'hotels', selectedHotel.id, 'procurement_requisitions');
    const q = query(requisitionsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const requisitionsData: PurchaseRequisition[] = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            hotelId: selectedHotel.id,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            approvedAt: data.approvedAt?.toDate(),
            rejectedAt: data.rejectedAt?.toDate(),
          } as PurchaseRequisition;
        });

        setRequisitions(requisitionsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching requisitions:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    requisitions,
    loading,
    error,
    createRequisition,
    updateRequisition,
    submitRequisition,
    approveRequisition,
    rejectRequisition,
    deleteRequisition,
    getRequisitionById,
  };
};

