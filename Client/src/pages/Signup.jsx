import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import authImage from '@/assets/img 2.avif';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/components/layout/AuthLayout';
import Seo from '@/components/shared/Seo';
import GoogleIcon from '@/components/shared/GoogleIcon';
import { useToast } from '@/components/shared/useToast';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';
import api from '@/lib/api';

const EMPTY_FORM = {
  name: '',
  userName: '',
  email: '',
  password: '',
  role: 'buyer',
};

const RESEND_COOLDOWN_SECONDS = 60;

export default function Signup() {
  const navigate = useNavigate();
  const { showToast, dismissToast } = useToast();
  const googleEnabled = useFeatureFlag('enable_google_oauth');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [emailSent, setEmailSent] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [signupEmail, setSignupEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendType, setResendType] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);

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
    setSuccess('');
  };

  useEffect(() => {
    if (!modalOpen || resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [modalOpen, resendCooldown]);

  const openOtpModal = (email, sent) => {
    setSignupEmail(email);
    setEmailSent(sent);
    resetModalState();
    setModalOpen(true);
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setSuccess('');
    setLoading(true);
    const submittedEmail = form.email.trim();

    try {
      const { data } = await api.post('/auth/signup', form);
      setSuccess(
        data.message ||
          'Signup successful. Enter the 6-digit code we sent to your email.',
      );
      setForm(EMPTY_FORM);
      setLoading(false);
      openOtpModal(data.email || submittedEmail, data.emailSent !== false);
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;

      if (status === 409 && data?.requiresOtp) {
        setSuccess(
          data.message ||
            'Enter the code we sent to your email, or use "Resend code".',
        );
        setForm(EMPTY_FORM);
        setLoading(false);
        openOtpModal(data.email || submittedEmail, false);
        return;
      }

      setLoading(false);
      showToast({
        type: 'error',
        title: 'Signup failed',
        description:
          data?.message ||
          error.message ||
          'Unable to create your account.',
      });
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    if (verifying || resending || otp.length !== 6 || !signupEmail) return;
    setVerifying(true);
    setVerifyError('');

    try {
      await api.post('/auth/signup/verify-otp', {
        email: signupEmail,
        otp,
      });
      setModalOpen(false);
      resetModalState();
      setSuccess('');
      navigate('/login?verified=true');
    } catch (error) {
      setVerifying(false);
      setVerifyError(
        error.response?.data?.message ||
          error.message ||
          'Invalid code. Please try again.',
      );
      document.getElementById('signup-otp')?.focus();
    }
  };

  const handleResend = async () => {
    if (resending || resendCooldown > 0 || !signupEmail) return;
    setResending(true);
    setResendMessage('');
    setResendType('');

    try {
      const { data } = await api.post('/auth/signup/resend-otp', {
        email: signupEmail,
      });
      setResendType('info');
      setResendMessage(
        data.message || 'A new code has been sent. Check your inbox.',
      );
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setVerifyError('');
      setOtp('');
      document.getElementById('signup-otp')?.focus();
    } catch (error) {
      setResendType('error');
      setResendMessage(
        error.response?.data?.message ||
          error.message ||
          'Could not resend the code. Please try again.',
      );
      if (error.response?.status === 429) {
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <Seo title="Sign up — PropVista" description="Create your PropVista account." />
      <AuthLayout
      image={authImage}
      headline="Step into a world of curated elegance."
      caption="Join thousands discovering their next chapter."
    >
      <div className="space-y-6">
        {/* Heading */}
        <div className="space-y-1">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Create your account
          </h1>
          <p className="text-sm text-neutral-500">
            Begin your journey to a better home.
          </p>
        </div>

        {/* Form */}
        <form className="space-y-3" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="Jane Doe"
              className="h-10 bg-white"
              required
              disabled={loading || Boolean(success)}
              value={form.name}
              onChange={(e) =>
                setForm((current) => ({ ...current, name: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="userName">Username</Label>
            <Input
              id="userName"
              name="userName"
              type="text"
              placeholder="janedoe"
              className="h-10 bg-white"
              required
              disabled={loading || Boolean(success)}
              value={form.userName}
              onChange={(e) =>
                setForm((current) => ({ ...current, userName: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              className="h-10 bg-white"
              required
              disabled={loading || Boolean(success)}
              value={form.email}
              onChange={(e) =>
                setForm((current) => ({ ...current, email: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                className="h-10 bg-white pr-10"
                required
                minLength={8}
                disabled={loading || Boolean(success)}
                value={form.password}
                onChange={(e) =>
                  setForm((current) => ({
                    ...current,
                    password: e.target.value,
                  }))
                }
              />
              <button
                type="button"
                disabled={loading || Boolean(success)}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-neutral-500 hover:text-neutral-900"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Account type</Label>
            <select
              id="role"
              name="role"
              disabled={loading || Boolean(success)}
              className="h-10 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              value={form.role}
              onChange={(e) =>
                setForm((current) => ({ ...current, role: e.target.value }))
              }
            >
              <option value="buyer">Buyer</option>
              <option value="seller">Seller</option>
            </select>
          </div>

          <Button
            type="submit"
            className="h-10 w-full bg-sky-600 hover:bg-sky-700"
            disabled={loading || Boolean(success)}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        {googleEnabled && (
        <div className="space-y-3">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-neutral-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-neutral-500">
                or continue with email
              </span>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full bg-white"
            onClick={() => {
              window.location.href = '/api/auth/google/start';
            }}
          >
            <GoogleIcon />
            Sign up with Google
          </Button>
        </div>
        )}

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="signup-otp-title"
              className="max-h-[90vh] w-full max-w-md space-y-6 overflow-y-auto rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center shadow-2xl"
            >
              <div className="space-y-2">
                <h2
                  id="signup-otp-title"
                  className="font-serif text-3xl font-semibold text-neutral-900"
                >
                  Check your email
                </h2>
                <p className="text-sm text-neutral-500" role="status">
                  {emailSent ? (
                    <>
                      We sent a 6-digit code to{' '}
                      <span className="font-medium text-neutral-900">
                        {signupEmail}
                      </span>
                      .
                    </>
                  ) : (
                    <>
                      Enter the 6-digit code sent to{' '}
                      <span className="font-medium text-neutral-900">
                        {signupEmail}
                      </span>
                      . If it did not arrive or has expired, use &ldquo;Resend
                      code&rdquo; below.
                    </>
                  )}
                </p>
              </div>

              <form className="space-y-4" onSubmit={handleVerifyOtp}>
                <div className="space-y-2">
                  <Label htmlFor="signup-otp" className="sr-only">
                    6-digit verification code
                  </Label>
                  <Input
                    id="signup-otp"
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
                  I&apos;ll verify later
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-sm text-neutral-500">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-neutral-900 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
    </>
  );
}
