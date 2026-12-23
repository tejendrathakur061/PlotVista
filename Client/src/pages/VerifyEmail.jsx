import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import authImage from '@/assets/img 2.avif';
import AuthLayout from '@/components/layout/AuthLayout';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function VerifyEmail() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = new URLSearchParams(window.location.search).get('token');
  const [result, setResult] = useState({
    loading: Boolean(token),
    message: token ? '' : 'Verification token is missing.',
    success: false,
  });
  const requestStarted = useRef(false);

  useEffect(() => {
    if (!token) {
      showToast({
        type: 'error',
        title: 'Verification link is missing',
        description: 'Open the verification link from your email.',
      });
    }
  }, [showToast, token]);

  useEffect(() => {
    if (!token || requestStarted.current) return;
    requestStarted.current = true;

    api
      .get('/auth/verify-email', { params: { token } })
      .then(({ data }) => {
        setResult({ loading: false, message: data.message, success: true });
        showToast({
          type: 'success',
          title: 'Email verified',
          description: data.message,
        });
      })
      .catch((error) => {
        const message =
          error.response?.data?.message ||
          error.message ||
          'Email verification failed.';
        setResult({
          loading: false,
          message,
          success: false,
        });
        showToast({
          type: 'error',
          title: 'Email verification failed',
          description: message,
        });
      });
  }, [showToast, token]);

  useEffect(() => {
    if (!result.success) return undefined;

    const redirectTimer = setTimeout(
      () => navigate('/login', { replace: true }),
      1800,
    );
    return () => clearTimeout(redirectTimer);
  }, [navigate, result.success]);

  return (
    <AuthLayout
      image={authImage}
      headline="One last step to your new beginning."
      caption="Verify your email to finish creating your account."
    >
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="verification-title"
          className="w-full max-w-md space-y-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center shadow-2xl max-h-[90vh] overflow-y-auto"
        >
          <div className="space-y-2">
            <h1
              id="verification-title"
              className="font-serif text-3xl font-semibold text-neutral-900"
            >
              {result.loading
                ? 'Verifying your email'
                : result.success
                  ? 'Email verified'
                  : 'Verification failed'}
            </h1>
            <p className="text-sm text-neutral-500" role="status">
              {result.loading ? 'Please wait...' : result.message}
            </p>
          </div>
          {!result.loading && (
            <Button
              type="button"
              className="h-11 w-full bg-sky-600 hover:bg-sky-700"
              onClick={() => navigate('/login', { replace: true })}
            >
              {result.success ? 'Continue to sign in' : 'Back to sign in'}
            </Button>
          )}
        </section>
      </div>
    </AuthLayout>
  );
}
