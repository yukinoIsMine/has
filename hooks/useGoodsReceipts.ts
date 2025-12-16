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
import { GoodsReceiptNote, QualityInspectionStatus, ProcurementStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';
import { useInventory } from './useInventory';
import { useExpenses } from './useExpenses';

// Generate GRN number: GRN-{hotelId}-{year}-{sequence}
const generateGRNNumber = async (hotelId: string): Promise<string> => {
  const year = new Date().getFullYear();
  const prefix = `GRN-${hotelId.substring(0, 3).toUpperCase()}-${year}`;
  
  const goodsReceiptsRef = collection(db, 'hotels', hotelId, 'procurement_goodsReceipts');
  const q = query(
    goodsReceiptsRef,
    orderBy('grnNumber', 'desc'),
    limit(1)
  );
  
  const snapshot = await getDocs(q);
  let sequence = 1;
  
  if (!snapshot.empty) {
    const lastGRN = snapshot.docs[0].data().grnNumber as string;
    const lastSequence = parseInt(lastGRN.split('-').pop() || '0');
    if (lastGRN.startsWith(prefix)) {
      sequence = lastSequence + 1;
    }
  }
  
  return `${prefix}-${sequence.toString().padStart(4, '0')}`;
};

export const useGoodsReceipts = () => {
  const [goodsReceipts, setGoodsReceipts] = useState<GoodsReceiptNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();
  const { updateProduct, getProductById } = useInventory();
  const { createExpense } = useExpenses();

  const createGoodsReceipt = async (
    grnData: Omit<GoodsReceiptNote, 'id' | 'grnNumber' | 'status' | 'stockUpdated' | 'averageUnitCostUpdated' | 'threeWayMatchStatus' | 'createdAt' | 'updatedAt' | 'createdBy' | 'hotelId'>
  ) => {
    if (!selectedHotel || !user) {
      throw new Error('No hotel selected or user not authenticated');
    }

    setError(null);
    try {
      const grnNumber = await generateGRNNumber(selectedHotel.id);
      const totalAmount = grnData.items.reduce(
        (sum, item) => sum + item.totalPrice,
        0
      );

      const docRef = await addDoc(
        collection(db, 'hotels', selectedHotel.id, 'procurement_goodsReceipts'),
        {
          ...grnData,
          grnNumber,
          hotelId: selectedHotel.id,
          totalAmount,
          status: 'pending' as ProcurementStatus,
          qualityInspectionStatus: 'pending' as QualityInspectionStatus,
          threeWayMatchStatus: 'pending',
          stockUpdated: false,
          averageUnitCostUpdated: false,
          receivingClerk: user.uid,
          receivingDate: new Date(),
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

  const updateGoodsReceipt = async (id: string, grnData: Partial<GoodsReceiptNote>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_goodsReceipts', id),
        {
          ...grnData,
          updatedAt: serverTimestamp(),
        }
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const performQualityInspection = async (
    id: string,
    status: QualityInspectionStatus,
    notes?: string
  ) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    return updateGoodsReceipt(id, {
      qualityInspectionStatus: status,
      qualityInspectedBy: user.uid,
      qualityInspectionDate: new Date(),
      qualityInspectionNotes: notes,
    });
  };

  const updateStockFromGRN = async (id: string) => {
    if (!selectedHotel) return;

    try {
      const grn = await getGoodsReceiptById(id);
      if (!grn || grn.stockUpdated) {
        return;
      }

      // Update inventory stock and calculate average unit cost
      for (const item of grn.items) {
        const product = await getProductById(item.productId);
        if (product) {
          const newStock = product.stock + item.deliveredQuantity;
          
          // Calculate average unit cost: (oldCost * oldStock + newCost * newQty) / newStock
          const oldTotalValue = product.cost * product.stock;
          const newTotalValue = item.unitPrice * item.deliveredQuantity;
          const newAverageCost = newStock > 0 
            ? (oldTotalValue + newTotalValue) / newStock 
            : item.unitPrice;

          await updateProduct(item.productId, {
            stock: newStock,
            cost: newAverageCost,
          });
        }
      }

      // Mark GRN as stock updated
      await updateGoodsReceipt(id, {
        stockUpdated: true,
        averageUnitCostUpdated: true,
      });
    } catch (err) {
      console.error('Error updating stock from GRN:', err);
      throw err;
    }
  };

  const performThreeWayMatch = async (
    id: string,
    poTotal: number,
    invoiceTotal?: number
  ) => {
    if (!selectedHotel) return;

    try {
      const grn = await getGoodsReceiptById(id);
      if (!grn) return;

      const discrepancies: string[] = [];
      let itemsMatch = true;
      let quantitiesMatch = true;
      let pricesMatch = true;

      // Compare GRN with PO
      if (Math.abs(grn.totalAmount - poTotal) > 0.01) {
        pricesMatch = false;
        discrepancies.push(`Total amount mismatch: GRN (${grn.totalAmount}) vs PO (${poTotal})`);
      }

      // Compare with invoice if provided
      if (invoiceTotal !== undefined) {
        if (Math.abs(grn.totalAmount - invoiceTotal) > 0.01) {
          pricesMatch = false;
          discrepancies.push(`Total amount mismatch: GRN (${grn.totalAmount}) vs Invoice (${invoiceTotal})`);
        }
      }

      const matchStatus = discrepancies.length === 0 ? 'matched' : 'mismatched';

      const updateData: any = {
        threeWayMatchStatus: matchStatus,
      };

      // Only include threeWayMatchNotes if there are discrepancies
      if (discrepancies.length > 0) {
        updateData.threeWayMatchNotes = discrepancies.join('; ');
      }

      await updateGoodsReceipt(id, updateData);
    } catch (err) {
      console.error('Error performing three-way match:', err);
      throw err;
    }
  };

  const approveGoodsReceipt = async (id: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }
    
    // Get GRN details before updating
    const grn = await getGoodsReceiptById(id);
    if (!grn) {
      throw new Error('Goods receipt not found');
    }
    
    // Update stock when GRN is approved
    await updateStockFromGRN(id);
    
    // Create expense entry for the procurement
    try {
      await createExpense({
        hotelId: selectedHotel!.id,
        category: 'supplies' as const, // Procurement expenses are typically supplies
        amount: grn.totalAmount,
        description: `Procurement: ${grn.grnNumber} - ${grn.items.map(i => i.productName).join(', ')}`,
        date: grn.receivingDate,
        vendor: grn.vendor.name,
        notes: `Auto-generated from GRN ${grn.grnNumber}. PO: ${grn.purchaseOrderNumber}. Items: ${grn.items.length}`,
        createdBy: user.uid,
        createdAt: new Date(),
      });
    } catch (expenseError) {
      // Log error but don't fail the GRN approval if expense creation fails
      console.error('Failed to create expense from GRN:', expenseError);
      // You might want to show a warning toast here
    }
    
    return updateGoodsReceipt(id, {
      status: 'approved' as ProcurementStatus,
    });
  };

  const deleteGoodsReceipt = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_goodsReceipts', id)
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const getGoodsReceiptById = async (id: string): Promise<GoodsReceiptNote | null> => {
    if (!selectedHotel) return null;
    
    try {
      const grnDoc = await getDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_goodsReceipts', id)
      );
      if (grnDoc.exists()) {
        const data = grnDoc.data();
        return {
          id: grnDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          receivingDate: data.receivingDate?.toDate() || new Date(),
          qualityInspectionDate: data.qualityInspectionDate?.toDate(),
        } as GoodsReceiptNote;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching goods receipt:', err);
      return null;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      setGoodsReceipts([]);
      return;
    }
    
    setLoading(true);
    setError(null);

    const goodsReceiptsRef = collection(db, 'hotels', selectedHotel.id, 'procurement_goodsReceipts');
    const q = query(goodsReceiptsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const receiptsData: GoodsReceiptNote[] = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            hotelId: selectedHotel.id,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            receivingDate: data.receivingDate?.toDate() || new Date(),
            qualityInspectionDate: data.qualityInspectionDate?.toDate(),
          } as GoodsReceiptNote;
        });

        setGoodsReceipts(receiptsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching goods receipts:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    goodsReceipts,
    loading,
    error,
    createGoodsReceipt,
    updateGoodsReceipt,
    performQualityInspection,
    updateStockFromGRN,
    performThreeWayMatch,
    approveGoodsReceipt,
    deleteGoodsReceipt,
    getGoodsReceiptById,
  };
};

