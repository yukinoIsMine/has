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
  orderBy,
  getDocs,
  limit
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { QuotationRequest, VendorQuotation, ProcurementStatus } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';
import { useAuthStore } from '@/stores/authStore';

// Generate QR number: QR-{hotelId}-{year}-{sequence}
const generateQRNumber = async (hotelId: string): Promise<string> => {
  const year = new Date().getFullYear();
  const prefix = `QR-${hotelId.substring(0, 3).toUpperCase()}-${year}`;
  
  const quotationsRef = collection(db, 'hotels', hotelId, 'procurement_quotations');
  const q = query(
    quotationsRef,
    orderBy('qrNumber', 'desc'),
    limit(1)
  );
  
  const snapshot = await getDocs(q);
  let sequence = 1;
  
  if (!snapshot.empty) {
    const lastQR = snapshot.docs[0].data().qrNumber as string;
    const lastSequence = parseInt(lastQR.split('-').pop() || '0');
    if (lastQR.startsWith(prefix)) {
      sequence = lastSequence + 1;
    }
  }
  
  return `${prefix}-${sequence.toString().padStart(4, '0')}`;
};

export const useQuotations = () => {
  const [quotationRequests, setQuotationRequests] = useState<QuotationRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();
  const { user } = useAuthStore();

  // Create Quotation Request from approved PR
  const createQuotationRequest = async (
    quotationData: Omit<QuotationRequest, 'id' | 'qrNumber' | 'status' | 'vendorQuotes' | 'createdAt' | 'updatedAt' | 'createdBy' | 'hotelId'>
  ) => {
    if (!selectedHotel || !user) {
      throw new Error('No hotel selected or user not authenticated');
    }

    setError(null);
    try {
      const qrNumber = await generateQRNumber(selectedHotel.id);

      const docRef = await addDoc(
        collection(db, 'hotels', selectedHotel.id, 'procurement_quotations'),
        {
          ...quotationData,
          qrNumber,
          hotelId: selectedHotel.id,
          status: 'pending' as ProcurementStatus,
          vendorQuotes: [],
          minimumQuotesRequired: quotationData.minimumQuotesRequired || 3,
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

  // Add vendor quotation to a quotation request
  const addVendorQuotation = async (
    quotationRequestId: string,
    vendorQuote: Omit<VendorQuotation, 'id' | 'hotelId' | 'quotationRequestId' | 'createdAt' | 'updatedAt' | 'createdBy'>
  ) => {
    if (!selectedHotel || !user) {
      throw new Error('No hotel selected or user not authenticated');
    }

    setError(null);
    try {
      // Add vendor quote to subcollection
      const quoteRef = await addDoc(
        collection(db, 'hotels', selectedHotel.id, 'procurement_quotations', quotationRequestId, 'vendorQuotes'),
        {
          ...vendorQuote,
          hotelId: selectedHotel.id,
          quotationRequestId,
          isSelected: false,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }
      );

      // Update quotation request to include the new quote ID
      const qrRef = doc(db, 'hotels', selectedHotel.id, 'procurement_quotations', quotationRequestId);
      const qrDoc = await getDoc(qrRef);
      if (qrDoc.exists()) {
        const currentQuotes = qrDoc.data().vendorQuotes || [];
        await updateDoc(qrRef, {
          vendorQuotes: [...currentQuotes, quoteRef.id],
          updatedAt: serverTimestamp(),
        });
      }

      return quoteRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Get all vendor quotations for a quotation request
  const getVendorQuotations = useCallback(async (quotationRequestId: string): Promise<VendorQuotation[]> => {
    if (!selectedHotel) return [];

    try {
      const quotesRef = collection(
        db,
        'hotels',
        selectedHotel.id,
        'procurement_quotations',
        quotationRequestId,
        'vendorQuotes'
      );
      const q = query(quotesRef, orderBy('total', 'asc'));
      const snapshot = await getDocs(q);

      return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          hotelId: selectedHotel.id,
          quotationRequestId,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
          deliveryDate: data.deliveryDate?.toDate(),
          validityDate: data.validityDate?.toDate(),
        } as VendorQuotation;
      });
    } catch (err) {
      console.error('Error fetching vendor quotations:', err);
      return [];
    }
  }, [selectedHotel]);

  // Select a vendor quotation (best quote)
  const selectVendorQuotation = async (quotationRequestId: string, quoteId: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // Unselect all quotes first
      const quotes = await getVendorQuotations(quotationRequestId);
      for (const quote of quotes) {
        await updateDoc(
          doc(db, 'hotels', selectedHotel.id, 'procurement_quotations', quotationRequestId, 'vendorQuotes', quote.id),
          {
            isSelected: quote.id === quoteId,
            updatedAt: serverTimestamp(),
          }
        );
      }

      // Update quotation request
      await updateDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_quotations', quotationRequestId),
        {
          selectedQuoteId: quoteId,
          status: 'approved' as ProcurementStatus,
          updatedAt: serverTimestamp(),
        }
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Update quotation request
  const updateQuotationRequest = async (id: string, quotationData: Partial<QuotationRequest>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await updateDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_quotations', id),
        {
          ...quotationData,
          updatedAt: serverTimestamp(),
        }
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Delete quotation request
  const deleteQuotationRequest = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_quotations', id)
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Get quotation request by ID
  const getQuotationRequestById = async (id: string): Promise<QuotationRequest | null> => {
    if (!selectedHotel) return null;
    
    try {
      const qrDoc = await getDoc(
        doc(db, 'hotels', selectedHotel.id, 'procurement_quotations', id)
      );
      if (qrDoc.exists()) {
        const data = qrDoc.data();
        return {
          id: qrDoc.id,
          ...data,
          hotelId: selectedHotel.id,
          createdAt: data.createdAt?.toDate() || new Date(),
          updatedAt: data.updatedAt?.toDate() || new Date(),
        } as QuotationRequest;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching quotation request:', err);
      return null;
    }
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setQuotationRequests([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const quotationsRef = collection(db, 'hotels', selectedHotel.id, 'procurement_quotations');
    const q = query(quotationsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const quotationsData: QuotationRequest[] = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            hotelId: selectedHotel.id,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
          } as QuotationRequest;
        });

        setQuotationRequests(quotationsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching quotation requests:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    quotationRequests,
    loading,
    error,
    createQuotationRequest,
    addVendorQuotation,
    getVendorQuotations,
    selectVendorQuotation,
    updateQuotationRequest,
    deleteQuotationRequest,
    getQuotationRequestById,
  };
};

