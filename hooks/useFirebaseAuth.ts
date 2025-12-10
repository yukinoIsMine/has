import { useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  sendEmailVerification,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase/config';

export const useFirebaseAuth = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      return result.user;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (
    email: string,
    password: string,
    name: string
  ) => {
    setLoading(true);
    setError(null);
    try {
      // Step 0: Check if email is authorized (whitelist check)
      console.log('🔵 Step 0: Checking email authorization...');
      const normalizedEmail = email.toLowerCase().trim();
      const emailsRef = collection(db, 'authorizedEmails');
      const q = query(emailsRef, where('email', '==', normalizedEmail));
      const querySnapshot = await getDocs(q);
      
      if (querySnapshot.empty) {
        const errorMsg = 'This email address is not authorized to create an account. Please contact your administrator.';
        setError(errorMsg);
        throw new Error(errorMsg);
      }
      console.log('✅ Step 0 Complete: Email is authorized');

      console.log('🔵 Step 1: Creating Firebase Auth account...');
      const result = await createUserWithEmailAndPassword(auth, email, password);
      const user = result.user;
      console.log('✅ Step 1 Complete: Auth account created, UID:', user.uid);

      console.log('🔵 Step 2: Updating user profile...');
      await updateProfile(user, { displayName: name });
      console.log('✅ Step 2 Complete: Profile updated');

      console.log('🔵 Step 3: Creating Firestore user document...');
      console.log('Document path: users/' + user.uid);
      console.log('Document data:', { email, name, role: null, customRoleId: null, hotelId: null });
      
      await setDoc(doc(db, 'users', user.uid), {
        email,
        name,
        role: null, // No role assigned initially
        customRoleId: null, // Will be assigned by Super Admin
        hotelId: null, // Will be assigned by Super Admin
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      
      console.log('✅ Step 3 Complete: Firestore document created!');

      console.log('🔵 Step 4: Sending verification email...');
      await sendEmailVerification(user);
      console.log('✅ Step 4 Complete: Verification email sent!');
      console.log('🎉 Registration successful!');

      return user;
    } catch (err) {
      console.error('❌ Registration Error:', err);
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    setError(null);
    try {
      await signOut(auth);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const resendVerificationEmail = async () => {
    setLoading(true);
    setError(null);
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('No user is currently signed in');
      }
      await sendEmailVerification(user);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const checkEmailVerified = async (): Promise<boolean> => {
    try {
      const user = auth.currentUser;
      if (!user) {
        return false;
      }
      // Reload user to get fresh data from Firebase
      await user.reload();
      return user.emailVerified;
    } catch (err) {
      console.error('Error checking email verification:', err);
      return false;
    }
  };

  return {
    login,
    register,
    logout,
    resetPassword,
    resendVerificationEmail,
    checkEmailVerified,
    loading,
    error,
  };
};
