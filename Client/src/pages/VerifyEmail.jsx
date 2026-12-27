import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import authImage from '@/assets/img 2.avif';
import AuthLayout from '@/components/layout/AuthLayout';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const initialToken = () =>
  new URLSearchParams(window.location.search).get('token') || '';

const friendlyError = (error) => {
  const status = error.response?.status;
  const message = error.response?.data?.message || '';

  if (/already verified/i.test(message) || status === 404) {
    return 'This email address is already verified. Please sign in with your email and password.';
  }
  if (status === 400) {
    return 'This verification link is invalid, has expired, or was already used. Request a new verification email and try again.';
  }
  return (
    message ||
    'We could not verify your email right now. Check your connection and try again.'
  );
};

export default function VerifyEmail() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = useRef(initialToken()).current;
  const requestStarted = useRef(false);
  const [status, setStatus] = useState(() => (token ? 'loading' : 'error'));
  const [message, setMessage] = useState(() =>
    token
      ? ''
      : 'This verification link is invalid. No verification token was found. Open the link from your verification email.',
  );
  const [canRetry, setCanRetry] = useState(false);

  const verify = useCallback(() => {
    if (!token || requestStarted.current) return;
    requestStarted.current = true;
    setStatus('loading');
    setMessage('');
    setCanRetry(false);

    api
      .get('/auth/verify-email', { params: { token } })
      .then(() => {
        navigate('/login?verified=true', { replace: true });
      })
      .catch((error) => {
        const text = friendlyError(error);
        setStatus('error');
        setMessage(text);
        setCanRetry(!error.response || error.response.status >= 500);
        if (!error.response || error.response.status >= 500) {
          showToast({
            type: 'error',
            title: 'Email verification failed',
            description: text,
          });
        }
      });
  }, [navigate, showToast, token]);

  useEffect(() => {
    verify();
  }, [verify]);

  if (status === 'loading') {
    return (
      <AuthLayout
        image={authImage}
        headline="One last step to your new beginning."
        caption="Verify your email to finish creating your account."
      >
        <div
          className="flex min-h-[160px] items-center justify-center"
          role="status"
          aria-label="Loading"
        >
          <LoaderCircle
            size={28}
            className="animate-spin text-neutral-900"
            aria-hidden="true"
          />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      image={authImage}
      headline="One last step to your new beginning."
      caption="Verify your email to finish creating your account."
    >
      <div className="space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Verification link invalid or expired
          </h1>
          <p
            className="text-sm text-neutral-500"
            role="status"
            aria-live="polite"
          >
            {message}
          </p>
        </div>

        <div className="space-y-3">
          {canRetry && (
            <Button
              type="button"
              className="h-11 w-full bg-sky-600 hover:bg-sky-700"
              onClick={() => {
                requestStarted.current = false;
                verify();
              }}
            >
              Try again
            </Button>
          )}
          <Button
            type="button"
            className="h-11 w-full bg-sky-600 hover:bg-sky-700"
            onClick={() => navigate('/login', { replace: true })}
          >
            Go to login
          </Button>
          <p className="text-sm text-neutral-500">
            Need a new link?{' '}
            <Link
              to="/login"
              className="font-medium text-sky-600 underline underline-offset-2 hover:text-sky-700"
            >
              Resend verification email
            </Link>{' '}
            from the login page.
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
