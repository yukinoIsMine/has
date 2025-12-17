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
import { FitnessMember } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useFitnessMembers = () => {
  const [members, setMembers] = useState<FitnessMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  const getMemberById = async (id: string): Promise<FitnessMember | null> => {
    if (!selectedHotel) return null;
    
    try {
      const memberDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessMembers', id));
      if (memberDoc.exists()) {
        return {
          id: memberDoc.id,
          ...memberDoc.data(),
          hotelId: selectedHotel.id,
          membershipStartDate: memberDoc.data().membershipStartDate?.toDate() || new Date(),
          membershipEndDate: memberDoc.data().membershipEndDate?.toDate() || new Date(),
          createdAt: memberDoc.data().createdAt?.toDate() || new Date(),
          updatedAt: memberDoc.data().updatedAt?.toDate() || new Date(),
        } as FitnessMember;
      }
      return null;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching member:', err);
      return null;
    }
  };

  const createMember = async (memberData: Omit<FitnessMember, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = memberData;
      
      // Calculate isActive based on current date vs end date
      const now = new Date();
      const isActive = memberData.membershipEndDate >= now;
      
      // Prepare the document data, excluding undefined fields
      const docData: Record<string, unknown> = {
        memberName: dataWithoutHotelId.memberName,
        membershipStartDate: Timestamp.fromDate(memberData.membershipStartDate),
        membershipEndDate: Timestamp.fromDate(memberData.membershipEndDate),
        membershipPrice: dataWithoutHotelId.membershipPrice,
        paymentMethod: dataWithoutHotelId.paymentMethod,
        isActive,
        createdBy: dataWithoutHotelId.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // Only include optional fields if they have values
      if (dataWithoutHotelId.email) {
        docData.email = dataWithoutHotelId.email;
      }
      if (dataWithoutHotelId.phone) {
        docData.phone = dataWithoutHotelId.phone;
      }
      if (dataWithoutHotelId.notes) {
        docData.notes = dataWithoutHotelId.notes;
      }
      
      console.log('Creating member with data:', docData);
      const docRef = await addDoc(collection(db, 'hotels', selectedHotel.id, 'fitnessMembers'), docData);
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      console.error('Error creating member:', err);
      setError(errorMessage);
      throw err;
    }
  };

  const updateMember = async (id: string, memberData: Partial<FitnessMember>) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hotelId, ...dataWithoutHotelId } = memberData;
      
      const updateData: Record<string, unknown> = {
        ...dataWithoutHotelId,
        updatedAt: serverTimestamp(),
      };

      if (memberData.membershipStartDate) {
        updateData.membershipStartDate = Timestamp.fromDate(memberData.membershipStartDate);
      }
      if (memberData.membershipEndDate) {
        updateData.membershipEndDate = Timestamp.fromDate(memberData.membershipEndDate);
        // Recalculate isActive when end date changes
        const now = new Date();
        updateData.isActive = memberData.membershipEndDate >= now;
      }

      await updateDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessMembers', id), updateData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const deleteMember = async (id: string) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }
    
    setError(null);
    try {
      await deleteDoc(doc(db, 'hotels', selectedHotel.id, 'fitnessMembers', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  const getActiveMembers = (): FitnessMember[] => {
    const now = new Date();
    return members.filter(m => {
      // Recalculate isActive based on current date
      return m.membershipEndDate >= now;
    });
  };

  useEffect(() => {
    if (!selectedHotel) {
      queueMicrotask(() => setMembers([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const membersRef = collection(db, 'hotels', selectedHotel.id, 'fitnessMembers');
    const q = query(membersRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const membersData: FitnessMember[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          membershipStartDate: doc.data().membershipStartDate?.toDate() || new Date(),
          membershipEndDate: doc.data().membershipEndDate?.toDate() || new Date(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate() || new Date(),
        } as FitnessMember));

        setMembers(membersData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching members:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  return {
    members,
    loading,
    error,
    getMemberById,
    createMember,
    updateMember,
    deleteMember,
    getActiveMembers,
  };
};
