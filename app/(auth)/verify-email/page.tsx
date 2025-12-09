'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Hotel, Loader2, Mail, CheckCircle2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { auth } from '@/lib/firebase/config';

export default function VerifyEmailPage() {
  const router = useRouter();
  const { resendVerificationEmail, checkEmailVerified, logout, loading } = useFirebaseAuth();
  const { user, loading: authLoading } = useAuth();
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [userEmail, setUserEmail] = useState<string>('');

  // Get user email
  useEffect(() => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      setUserEmail(currentUser.email || '');
    }
  }, []);

  // Redirect if already verified
  useEffect(() => {
    if (!authLoading && user && user.emailVerified) {
      router.push('/select-hotel');
    }
  }, [user, authLoading, router]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user && !auth.currentUser) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleResendEmail = async () => {
    if (resendCooldown > 0) return;

    try {
      await resendVerificationEmail();
      toast.success('Verification email sent! Please check your inbox.');
      setResendCooldown(60); // 60 second cooldown
    } catch (error) {
      console.error('Resend verification error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to send verification email';
      toast.error(errorMessage);
    }
  };

  const handleCheckVerification = async () => {
    setCheckingVerification(true);
    try {
      const isVerified = await checkEmailVerified();
      if (isVerified) {
        toast.success('Email verified successfully!');
        // Force auth state to refresh
        await auth.currentUser?.reload();
        // Redirect will happen automatically via useEffect
        router.push('/select-hotel');
      } else {
        toast.error('Email not verified yet. Please check your email and click the verification link.');
      }
    } catch (error) {
      console.error('Check verification error:', error);
      toast.error('Failed to check verification status');
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      router.push('/login');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Failed to logout');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-4 text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center">
            <Mail className="w-10 h-10 text-white" />
          </div>
          <div>
            <CardTitle className="text-3xl font-bold">Verify Your Email</CardTitle>
            <CardDescription className="text-base mt-2">
              We&apos;ve sent a verification link to your email
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
            <p className="text-sm text-blue-900 font-medium">
              Verification email sent to:
            </p>
            <p className="text-sm text-blue-700 font-semibold break-all">
              {userEmail}
            </p>
          </div>

          <div className="space-y-3 text-sm text-gray-600">
            <p className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">1.</span>
              <span>Check your email inbox (and spam folder)</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">2.</span>
              <span>Click the verification link in the email</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="text-blue-600 mt-0.5">3.</span>
              <span>Return here and click &quot;I&apos;ve Verified&quot;</span>
            </p>
          </div>

          <div className="border-t pt-4 space-y-3">
            <Button
              onClick={handleCheckVerification}
              className="w-full"
              disabled={checkingVerification || loading}
            >
              {checkingVerification ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Checking...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  I&apos;ve Verified
                </>
              )}
            </Button>

            <Button
              onClick={handleResendEmail}
              variant="outline"
              className="w-full"
              disabled={resendCooldown > 0 || loading}
            >
              {resendCooldown > 0 ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Resend in {resendCooldown}s
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Resend Verification Email
                </>
              )}
            </Button>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <div className="w-full border-t pt-4">
            <Button
              onClick={handleLogout}
              variant="ghost"
              className="w-full text-gray-600"
              disabled={loading}
            >
              Sign Out
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

