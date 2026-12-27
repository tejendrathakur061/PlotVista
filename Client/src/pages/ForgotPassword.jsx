import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import authImage from '@/assets/img 4.avif';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/components/layout/AuthLayout';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const RESEND_COOLDOWN_SECONDS = 60;

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { showToast, dismissToast } = useToast();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [requestedEmail, setRequestedEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMessage, setResendMessage] = useState('');
  const [resendType, setResendType] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!modalOpen || resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [modalOpen, resendCooldown]);

  const resetModalState = () => {
    setOtp('');
    setVerifying(false);
    setVerifyError('');
    setResending(false);
    setResendMessage('');
    setResendType('');
    setResendCooldown(0);
  };

  const closeModal = () => {
    setModalOpen(false);
    resetModalState();
  };

  const handleRequest = async (event) => {
    event.preventDefault();
    dismissToast();
    setError('');
    setLoading(true);
    const submittedEmail = email.trim();

    try {
      await api.post('/auth/forgot-password', { email: submittedEmail });
      setRequestedEmail(submittedEmail);
      resetModalState();
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setModalOpen(true);
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not send reset code',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to send a password reset code.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    if (verifying || resending || otp.length !== 6 || !requestedEmail) return;
    setVerifying(true);
    setVerifyError('');

    try {
      await api.post('/auth/forgot-password/verify-otp', {
        email: requestedEmail,
        otp,
      });
      setModalOpen(false);
      resetModalState();
      setPassword('');
      setConfirmPassword('');
      setError('');
      setStep('password');
    } catch (requestError) {
      setVerifying(false);
      setVerifyError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Invalid code. Please try again.',
      );
      document.getElementById('reset-otp')?.focus();
    }
  };

  const handleResend = async () => {
    if (resending || resendCooldown > 0 || !requestedEmail) return;
    setResending(true);
    setResendMessage('');
    setResendType('');

    try {
      const { data } = await api.post('/auth/forgot-password/resend-otp', {
        email: requestedEmail,
      });
      setResendType('info');
      setResendMessage(
        data.message || 'A new code has been sent. Check your inbox.',
      );
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setVerifyError('');
      setOtp('');
      document.getElementById('reset-otp')?.focus();
    } catch (requestError) {
      setResendType('error');
      setResendMessage(
        requestError.response?.data?.message ||
          requestError.message ||
          'Could not resend the code. Please try again.',
      );
      if (requestError.response?.status === 429) {
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setResending(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    dismissToast();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email: requestedEmail,
        newPassword: password,
      });
      navigate('/login?reset=true');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to reset your password.',
      );
    } finally {
      setLoading(false);
    }
  };

  const backToEmail = () => {
    setStep('email');
    setPassword('');
    setConfirmPassword('');
    setError('');
    closeModal();
  };

  return (
    <AuthLayout image={authImage}>
      <div className="space-y-8">
        {step === 'email' && (
          <>
            <div className="space-y-2">
              <h1 className="font-serif text-3xl font-semibold text-neutral-900">
                Reset your password
              </h1>
              <p className="text-sm text-neutral-500">
                Enter your email and we&rsquo;ll send you a 6-digit code.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleRequest}>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  className="h-11 bg-white"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  disabled={loading}
                />
              </div>

              <Button
                type="submit"
                className="h-11 w-full bg-sky-600 hover:bg-sky-700"
                disabled={loading}
              >
                {loading ? 'Sending...' : 'Send reset code'}
              </Button>
            </form>
          </>
        )}

        {step === 'password' && (
          <>
            <div className="space-y-2">
              <h1 className="font-serif text-3xl font-semibold text-neutral-900">
                Choose a new password
              </h1>
            </div>

            <form className="space-y-4" onSubmit={handleReset}>
              <div className="space-y-2">
                <Label htmlFor="password">New password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="h-11 bg-white pr-10"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-neutral-500 hover:text-neutral-900"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="text-xs text-neutral-500">
                  Password must include uppercase, lowercase, a number, and a
                  symbol.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  className="h-11 bg-white"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  disabled={loading}
                />
              </div>

              {error && (
                <p className="text-sm text-red-600" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="h-11 w-full bg-sky-600 hover:bg-sky-700"
                disabled={loading}
              >
                {loading ? 'Resetting...' : 'Reset Password'}
              </Button>
            </form>

            <button
              type="button"
              onClick={backToEmail}
              className="block w-full text-center text-sm text-neutral-500 transition-colors hover:text-neutral-900"
            >
              Use a different email
            </button>
          </>
        )}

        <p className="text-center text-sm text-neutral-500">
          Remembered your password?{' '}
          <Link
            to="/login"
            className="font-medium text-neutral-900 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-otp-title"
            className="max-h-[90vh] w-full max-w-md space-y-6 overflow-y-auto rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center shadow-2xl"
          >
            <div className="space-y-2">
              <h2
                id="reset-otp-title"
                className="font-serif text-3xl font-semibold text-neutral-900"
              >
                Check your email
              </h2>
              <p className="text-sm text-neutral-500" role="status">
                We sent a 6-digit code to{' '}
                <span className="font-medium text-neutral-900">
                  {requestedEmail}
                </span>
                . Enter it to continue.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleVerifyOtp}>
              <div className="space-y-2">
                <Label htmlFor="reset-otp" className="sr-only">
                  6-digit verification code
                </Label>
                <Input
                  id="reset-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  aria-invalid={Boolean(verifyError)}
                  className="h-12 bg-white text-center font-mono text-xl tracking-[0.4em]"
                  value={otp}
                  onChange={(event) => {
                    setOtp(event.target.value.replace(/\D/g, '').slice(0, 6));
                    if (verifyError) setVerifyError('');
                  }}
                  autoFocus
                  disabled={verifying || resending}
                  required
                />
              </div>

              {verifyError && (
                <p className="text-sm text-red-600" role="alert">
                  {verifyError}
                </p>
              )}

              <Button
                type="submit"
                className="h-11 w-full bg-sky-600 hover:bg-sky-700"
                disabled={verifying || resending || otp.length !== 6}
              >
                {verifying ? 'Verifying...' : 'Verify'}
              </Button>
            </form>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleResend}
                disabled={resending || resendCooldown > 0}
                className="text-sm font-medium text-sky-600 underline underline-offset-2 transition-colors hover:text-sky-700 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
              >
                {resending
                  ? 'Sending...'
                  : resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : 'Resend code'}
              </button>

              {resendMessage && (
                <p
                  className={
                    resendType === 'error'
                      ? 'text-sm text-red-600'
                      : 'text-sm text-neutral-600'
                  }
                  role="status"
                  aria-live="polite"
                >
                  {resendMessage}
                </p>
              )}

              <button
                type="button"
                onClick={closeModal}
                className="block w-full text-center text-sm text-neutral-500 transition-colors hover:text-neutral-900"
              >
                Cancel
              </button>
            </div>
          </section>
        </div>
      )}
    </AuthLayout>
  );
}
