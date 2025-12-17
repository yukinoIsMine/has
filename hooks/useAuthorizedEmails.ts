import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  doc, 
  addDoc, 
  deleteDoc, 
  serverTimestamp,
  orderBy,
  where,
  getDocs
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { AuthorizedEmail } from '@/types';
import { useAuthStore } from '@/stores/authStore';

export const useAuthorizedEmails = () => {
  const [authorizedEmails, setAuthorizedEmails] = useState<AuthorizedEmail[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuthStore();

  // Fetch all authorized emails (real-time)
  useEffect(() => {
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const emailsRef = collection(db, 'authorizedEmails');
    const q = query(emailsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const emailsData: AuthorizedEmail[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        } as AuthorizedEmail));

        setAuthorizedEmails(emailsData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching authorized emails:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Add email to whitelist (super admin only)
  const addAuthorizedEmail = async (email: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }

    if (user.role !== 'super_admin') {
      throw new Error('Only super admins can manage authorized emails');
    }

    // Normalize email (lowercase, trim)
    const normalizedEmail = email.toLowerCase().trim();

    // Check if email already exists
    const existingEmail = authorizedEmails.find(
      e => e.email.toLowerCase() === normalizedEmail
    );
    if (existingEmail) {
      throw new Error('Email is already in the authorized list');
    }

    setError(null);
    try {
      const docRef = await addDoc(collection(db, 'authorizedEmails'), {
        email: normalizedEmail,
        addedBy: user.uid,
        addedByName: user.name,
        createdAt: serverTimestamp(),
      });
      return docRef.id;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Remove email from whitelist (super admin only)
  const removeAuthorizedEmail = async (id: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }

    if (user.role !== 'super_admin') {
      throw new Error('Only super admins can manage authorized emails');
    }

    setError(null);
    try {
      await deleteDoc(doc(db, 'authorizedEmails', id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Check if email is authorized (can be called without authentication)
  const isEmailAuthorized = async (email: string): Promise<boolean> => {
    try {
      const normalizedEmail = email.toLowerCase().trim();
      const emailsRef = collection(db, 'authorizedEmails');
      const q = query(emailsRef, where('email', '==', normalizedEmail));
      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (err) {
      console.error('Error checking email authorization:', err);
      // In case of error, deny access for security
      return false;
    }
  };

  return {
    authorizedEmails,
    loading,
    error,
    addAuthorizedEmail,
    removeAuthorizedEmail,
    isEmailAuthorized,
  };
};
