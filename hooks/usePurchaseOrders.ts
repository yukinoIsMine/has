import { useState, useEffect, useCallback } from 'react';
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
  Timestamp,
  orderBy,
  getDocs,
  limit
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { PurchaseOrder, ProcurementStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';

// Generate PO number: PO-{hotelId}-{year}-{sequence}
const generatePONumber = async (hotelId: string): Promise<string> => {
  const year = new Date().getFullYear();
  const prefix = `PO-${hotelId.substring(0, 3).toUpperCase()}-${year}`;
  
  const purchaseOrdersRef = collection(db, 'hotels', hotelId, 'procurement_purchaseOrders');
  const q = query(
    purchaseOrdersRef,
    orderBy('poNumber', 'desc'),
    limit(1)
  );
  
  const snapshot = await getDocs(q);
  let sequence = 1;
  
  if (!snapshot.empty) {
    const lastPO = snapshot.docs[0].data().poNumber as string;
    const lastSequence = parseInt(lastPO.split('-').pop() || '0');
    if (lastPO.startsWith(prefix)) {
      sequence = lastSequence + 1;
    }
  }
  
  return `${prefix}-${sequence.toString().padStart(4, '0')}`;
};

export const usePurchaseOrders = () => {
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();

  const createPurchaseOrder = async (
    orderData: Omit<PurchaseOrder, 'id' | 'poNumber' | 'status' | 'createdAt' | 'updatedAt' | 'createdBy' | 'hotelId'>
  ) => {
    if (!selectedHotel || !user) {
      throw new Error('No hotel selected or user not authenticated');
    }

    setError(null);
    try {
      const poNumber = await generatePONumber(selectedHotel.id);

      // Convert Date objects to Firestore Timestamps and remove undefined values
      const firestoreData: Record<string, unknown> = {
        quotationRequestId: orderData.quotationRequestId,
        selectedQuotationId: orderData.selectedQuotationId,
        purchaseRequisitionId: orderData.purchaseRequisitionId,
        items: orderData.items,
        vendor: orderData.vendor,
        subtotal: orderData.subtotal,
        total: orderData.total,
        paymentMethod: orderData.paymentMethod,
        paymentTerms: orderData.paymentTerms,
        poNumber,
        hotelId: selectedHotel.id,
        status: 'draft' as ProcurementStatus,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // Only include optional fields if they have values (tax defaults to 0 if not provided)
      if (orderData.tax !== undefined && orderData.tax !== null) {
        firestoreData.tax = orderData.tax;
      } else {
        firestoreData.tax = 0; // Default to 0 if not provided
      }
      if (orderData.deliveryDate) {
        firestoreData.deliveryDate = Timestamp.fromDate(orderData.deliveryDate);
      }
      if (orderData.deliveryAddress) {
        firestoreData.deliveryAddress = orderData.deliveryAddress;
      }
      if (orderData.deliveryAddressMyanmar) {
        firestoreData.deliveryAddressMyanmar = orderData.deliveryAddressMyanmar;
      }
      if (orderData.notes) {
        firestoreData.notes = orderData.notes;
      }
      if (orderData.notesMyanmar) {
        firestoreData.notesMyanmar = orderData.notesMyanmar;
      }

      const docRef = await addDoc(
        collection(db, 'hotels', selectedHotel.id, 'procurement_purchaseOrders'),
        firestoreData
      );
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error creating purchase order:', err);
      console.error('Order data:', orderData);
      throw err;
    }
  };

  const updatePurchaseOrder = async (id: string, orderData: Partial<PurchaseOrder>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_purchaseOrders', id),
        {
          ...orderData,
          updatedAt: serverTimestamp(),
        }
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const approvePurchaseOrder = async (id: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    return updatePurchaseOrder(id, {
      status: 'approved' as ProcurementStatus,
      approvedBy: user.uid,
      approvedAt: new Date(),
    });
  };

  const signPurchaseOrder = async (id: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    return updatePurchaseOrder(id, {
      signedBy: user.uid,
      signedAt: new Date(),
      status: 'approved' as ProcurementStatus,
    });
  };

  const deletePurchaseOrder = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_purchaseOrders', id)
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const getPurchaseOrderById = useCallback(async (id: string): Promise<PurchaseOrder | null> => {
    if (!selectedHotel) return null;
    
    try {
      const poDoc = await getDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_purchaseOrders', id)
      );
      if (poDoc.exists()) {
        const data = poDoc.data();
        return {
          id: poDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          approvedAt: data.approvedAt?.toDate(),
          signedAt: data.signedAt?.toDate(),
          deliveryDate: data.deliveryDate?.toDate(),
        } as PurchaseOrder;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching purchase order:', err);
      return null;
    }
  }, [selectedHotel]);

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setPurchaseOrders([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const purchaseOrdersRef = collection(db, 'hotels', selectedHotel.id, 'procurement_purchaseOrders');
    const q = query(purchaseOrdersRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const ordersData: PurchaseOrder[] = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            hotelId: selectedHotel.id,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            approvedAt: data.approvedAt?.toDate(),
            signedAt: data.signedAt?.toDate(),
            deliveryDate: data.deliveryDate?.toDate(),
          } as PurchaseOrder;
        });

        setPurchaseOrders(ordersData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching purchase orders:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    purchaseOrders,
    loading,
    error,
    createPurchaseOrder,
    updatePurchaseOrder,
    approvePurchaseOrder,
    signPurchaseOrder,
    deletePurchaseOrder,
    getPurchaseOrderById,
  };
};

