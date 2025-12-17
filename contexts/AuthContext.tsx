'use client';

import { createContext, useContext, useEffect, ReactNode } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase/config';
import { useAuthStore } from '@/stores/authStore';
import { User } from '@/types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
}

type ErrorDetails = Record<string, string | undefined>;

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, loading, setUser } = useAuthStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        try {
          // Fetch user data from Firestore
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          let userDoc = await getDoc(userDocRef);
          
          // If document doesn't exist, wait a bit (user might be in the middle of registration)
          if (!userDoc.exists()) {
            // Wait 1 second and try again
            await new Promise(resolve => setTimeout(resolve, 1000));
            userDoc = await getDoc(userDocRef);
          }
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const user: User = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              name: userData.name || '',
              role: userData.role || null, // Only super_admin or null
              customRoleId: userData.customRoleId || null,
              hotelId: userData.hotelId || null,
              emailVerified: firebaseUser.emailVerified,
              createdAt: userData.createdAt?.toDate() || new Date(),
              updatedAt: userData.updatedAt?.toDate() || new Date(),
            };
            setUser(user);
          } else {
            console.error('User document does not exist in Firestore for uid:', firebaseUser.uid);
            setUser(null);
          }
        } catch (error) {
          // Handle Firestore connectivity errors gracefully
          if (error && typeof error === 'object' && 'code' in error) {
            const firebaseError = error as { code?: string; message?: string };
            if (firebaseError.code === 'unavailable' || firebaseError.code === 'failed-precondition') {
              console.warn('Firestore connection issue. Operating in offline mode.');
              // Don't set user to null on connectivity errors - keep current state
              return;
            }
          }

          // Log error details only if there's useful information
          if (error instanceof Error) {
            const errorDetails: ErrorDetails = {};
            if (error.message) {
              errorDetails.message = error.message;
            }
            if ('code' in error && typeof (error as { code?: string }).code === 'string') {
              errorDetails.code = (error as { code: string }).code;
            }
            if (error.stack) {
              errorDetails.stack = error.stack;
            }
            // Only log if we have at least a message or code
            if (errorDetails.message || errorDetails.code) {
              console.error('Error fetching user data:', errorDetails);
            } else {
              console.error('Error fetching user data:', error);
            }
          } else if (error) {
            // For non-Error objects, try to extract useful info
            const errorInfo: ErrorDetails = {
              type: typeof error,
            };
            if (error && typeof error === 'object') {
              if ('code' in error && typeof (error as { code?: string }).code === 'string') {
                errorInfo.code = (error as { code: string }).code;
              }
              if ('message' in error && typeof (error as { message?: string }).message === 'string') {
                errorInfo.message = (error as { message: string }).message;
              }
            }
            if (Object.keys(errorInfo).length > 1 || errorInfo.code || errorInfo.message) {
              console.error('Error fetching user data:', errorInfo);
            } else {
              console.error('Error fetching user data:', error);
            }
          }
          setUser(null);
        }
      } else {
        setUser(null);
      }
    });

    return () => unsubscribe();
  }, [setUser]);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
