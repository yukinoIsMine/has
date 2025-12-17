import { useState, useEffect, useCallback } from 'react';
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
import { StockAlert, StockAlertStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';

export const useStockAlerts = () => {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();

  const createAlert = async (alertData: Omit<StockAlert, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>) => {
    if (!selectedHotel || !user) {
      throw new Error('No hotel selected or user not authenticated');
    }

    setError(null);
    try {
      const docRef = await addDoc(
        collection(db, 'hotels', selectedHotel.id, 'procurement_stockAlerts'),
        {
          ...alertData,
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

  const updateAlert = async (id: string, alertData: Partial<StockAlert>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_stockAlerts', id),
        {
          ...alertData,
          updatedAt: serverTimestamp(),
        }
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const acknowledgeAlert = async (id: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    return updateAlert(id, {
      status: 'acknowledged' as StockAlertStatus,
      acknowledgedBy: user.uid,
      acknowledgedAt: new Date(),
    });
  };

  const resolveAlert = async (id: string) => {
    return updateAlert(id, {
      status: 'resolved' as StockAlertStatus,
      resolvedAt: new Date(),
    });
  };

  const deleteAlert = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_stockAlerts', id)
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Check for low stock and create automated alerts
  const checkAndCreateAutomatedAlerts = useCallback(async (products: Array<{ id: string; name: string; stock: number; lowStockThreshold?: number }>) => {
    if (!selectedHotel || !user) return;

    const activeAlerts = alerts.filter(a => a.status === 'active' && a.alertType === 'automated');
    const alertProductIds = new Set(activeAlerts.map(a => a.productId));

    for (const product of products) {
      const threshold = product.lowStockThreshold ?? 10; // Default threshold
      
      if (product.stock <= threshold && !alertProductIds.has(product.id)) {
        try {
          await createAlert({
            hotelId: selectedHotel.id,
            productId: product.id,
            productName: product.name,
            currentStock: product.stock,
            threshold,
            alertType: 'automated',
            status: 'active',
          });
        } catch (err) {
          console.error(`Failed to create alert for product ${product.id}:`, err);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHotel, user, alerts]);

  useEffect(() => {
    if (!selectedHotel) {
      setAlerts([]);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);

    const alertsRef = collection(db, 'hotels', selectedHotel.id, 'procurement_stockAlerts');
    const q = query(alertsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const alertsData: StockAlert[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
          acknowledgedAt: doc.data().acknowledgedAt?.toDate(),
          resolvedAt: doc.data().resolvedAt?.toDate(),
        } as StockAlert));

        setAlerts(alertsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching stock alerts:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    alerts,
    loading,
    error,
    createAlert,
    updateAlert,
    acknowledgeAlert,
    resolveAlert,
    deleteAlert,
    checkAndCreateAutomatedAlerts,
  };
};

