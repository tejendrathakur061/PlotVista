import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import authImage from '@/assets/img 4.avif';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/components/layout/AuthLayout';
import Seo from '@/components/shared/Seo';
import GoogleIcon from '@/components/shared/GoogleIcon';
import { useAuth } from '@/components/AuthProvider';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh: refreshAuth } = useAuth();
  const googleEnabled = useFeatureFlag('enable_google_oauth');
  const { showToast, dismissToast } = useToast();
  const verifiedToastShown = useRef('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyCodeSent, setVerifyCodeSent] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const [loginStep, setLoginStep] = useState('credentials');
  const [challengeId, setChallengeId] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [twoFactorAttempts, setTwoFactorAttempts] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const error = params.get('error');
    const messages = {
      oauth_cancelled: 'Google sign-in was cancelled.',
      google_account_conflict:
        'This Google account conflicts with an existing account.',
      email_not_verified: 'Please verify your email before linking Google.',
      google_auth_failed: 'Google sign-in failed. Please try again.',
    };
    if (error) {
      showToast({
        type: 'error',
        title: 'Sign in failed',
        description: messages[error] || 'Unable to sign in.',
      });
    }
    if (params.get('google_linked') === '1') {
      showToast({
        type: 'success',
        title: 'Google account linked',
        description: 'Your Google account is now linked.',
      });
    }
    const justVerified = params.get('verified') === 'true';
    const justReset = params.get('reset') === 'true';
    if (justVerified || justReset) {
      if (justVerified) params.delete('verified');
      if (justReset) params.delete('reset');
      const rest = params.toString();
      window.history.replaceState(
        null,
        '',
        `/login${rest ? `?${rest}` : ''}`,
      );
      const toastKey = justVerified ? 'verified' : 'reset';
      if (verifiedToastShown.current !== toastKey) {
        verifiedToastShown.current = toastKey;
        showToast(
          justVerified
            ? {
                type: 'success',
                title: 'Account verified!',
                description: 'Please log in to continue.',
              }
            : {
                type: 'success',
                title: 'Password reset',
                description: 'Password reset successfully. Please log in.',
              },
        );
      }
    }
  }, [location.search, showToast]);

  const finishLogin = async () => {
    const signedInUser = await refreshAuth();

    let pendingSave = null;
    try {
      const raw = sessionStorage.getItem('plotvista:pendingSave');
      pendingSave = raw ? JSON.parse(raw) : null;
    } catch {
      pendingSave = null;
    }

    if (pendingSave?.listingId) {
      sessionStorage.removeItem('plotvista:pendingSave');
      try {
        await api.post(`/saved/${pendingSave.listingId}`);
        showToast({
          type: 'success',
          title: 'Listing saved',
          description: `Saved “${pendingSave.title || 'listing'}” to your Favorites.`,
        });
        navigate(`/listings/${pendingSave.listingId}`, { replace: true });
        return;
      } catch (saveError) {
        showToast({
          type: 'error',
          title: 'Could not finish saving',
          description:
            saveError.response?.data?.message ||
            'Sign in succeeded, but the listing could not be saved. Open it and try again.',
        });
      }
    }

    if (signedInUser?.role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }

    let returnTo =
      typeof location.state?.from === 'string' ? location.state.from : null;
    let resumeSavedSearch = Boolean(location.state?.resumeSavedSearch);
    try {
      if (!returnTo) returnTo = sessionStorage.getItem('plotvista:returnTo');
      if (sessionStorage.getItem('plotvista:resumeSavedSearch') === '1') {
        resumeSavedSearch = true;
      }
      sessionStorage.removeItem('plotvista:returnTo');
      sessionStorage.removeItem('plotvista:resumeSavedSearch');
    } catch {
      // Storage can be unavailable; location state still carries the return.
    }

    if (
      typeof returnTo === 'string' &&
      returnTo.startsWith('/') &&
      !returnTo.startsWith('//')
    ) {
      navigate(returnTo, {
        replace: true,
        state: resumeSavedSearch ? { resumeSavedSearch: true } : undefined,
      });
      return;
    }

    navigate('/', {
      replace: true,
      state: { sellerVerificationPromptId: Date.now() },
    });
  };

  const handleSendVerificationCode = async () => {
    if (!email.trim()) return;
    dismissToast();
    setResending(true);
    setVerifyError('');

    try {
      const { data } = await api.post('/auth/signup/resend-otp', { email });
      setVerifyCodeSent(true);
      setVerifyCode('');
      showToast({
        type: 'success',
        title: 'Verification code sent',
        description: data.message,
      });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not send code',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to send the verification code.',
      });
    } finally {
      setResending(false);
    }
  };

  const handleVerifyEmail = async (event) => {
    event.preventDefault();
    if (verifyingEmail || verifyCode.length !== 6) return;
    dismissToast();
    setVerifyingEmail(true);
    setVerifyError('');

    try {
      await api.post('/auth/signup/verify-otp', {
        email,
        otp: verifyCode,
      });
      verifiedToastShown.current = '';
      navigate('/login?verified=true');
    } catch (error) {
      setVerifyError(
        error.response?.data?.message ||
          error.message ||
          'Invalid code. Please try again.',
      );
    } finally {
      setVerifyingEmail(false);
    }
  };

  const resetTwoFactorStep = (message) => {
    setLoginStep('credentials');
    setChallengeId('');
    setTwoFactorCode('');
    setUseRecoveryCode(false);
    setTwoFactorAttempts(0);
    if (message) {
      showToast({
        type: 'error',
        title: 'Sign in failed',
        description: message,
      });
    }
  };

  const handleCredentialsSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setNeedsVerification(false);
    setVerifyCodeSent(false);
    setVerifyCode('');
    setVerifyError('');
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    setEmail(formData.get('email'));

    try {
      const { data } = await api.post('/auth/login', {
        email: formData.get('email'),
        password: formData.get('password'),
      });

      if (data?.requires2FA) {
        setChallengeId(data.challengeId);
        setLoginStep('twoFactor');
        setTwoFactorCode('');
        setUseRecoveryCode(false);
        setTwoFactorAttempts(0);
        return;
      }

      showToast({
        type: 'success',
        title: 'Welcome back',
        description: 'You are signed in successfully.',
      });
      await finishLogin();
    } catch (error) {
      if (error.response?.status === 403) {
        setNeedsVerification(true);
      }
      showToast({
        type: 'error',
        title: 'Sign in failed',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to sign in.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setLoading(true);

    const code = twoFactorCode.trim();
    try {
      await api.post('/auth/2fa/challenge', {
        challengeId,
        code,
      });
      showToast({
        type: 'success',
        title: 'Welcome back',
        description: 'You are signed in successfully.',
      });
      await finishLogin();
    } catch (error) {
      const nextAttempts = twoFactorAttempts + 1;
      setTwoFactorAttempts(nextAttempts);

      if (nextAttempts >= 3) {
        resetTwoFactorStep(
          'Too many failed 2FA attempts. Please sign in again.',
        );
        return;
      }

      showToast({
        type: 'error',
        title: 'Invalid code',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to verify your 2FA code.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Seo title="Sign in — PropVista" description="Sign in to your PropVista account." />
      <AuthLayout image={authImage}>
      <div className="space-y-8">
        {/* Heading */}
        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            {loginStep === 'twoFactor' ? 'Two-factor check' : 'Welcome back'}
          </h1>
          <p className="text-sm text-neutral-500">
            {loginStep === 'twoFactor'
              ? 'Enter the code from your authenticator app.'
              : 'Sign in to continue your property journey.'}
          </p>
        </div>

        {loginStep === 'credentials' && (
          <form className="space-y-4" onSubmit={handleCredentialsSubmit}>
            <div className="space-y-2">
              <Label htmlFor="email">                {'Email'}
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                className="h-11 bg-white"
                required
                autoComplete="email"
                disabled={loading}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">                {'Password'}
              </Label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-neutral-500 transition-colors hover:text-neutral-900"
                >
                  {'Forgot password?'}
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="h-11 bg-white pr-10"
                  required
                  autoComplete="current-password"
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
            </div>

            <Button
              type="submit"
              className="h-11 w-full bg-sky-600 hover:bg-sky-700"
              disabled={loading}
            >
              {loading ? 'Loading…' : 'Sign in'}
            </Button>
          </form>
        )}

        {loginStep === 'credentials' && needsVerification && (
          <div className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <p className="text-sm text-neutral-600">
              Please verify your email before signing in.
            </p>
            {!verifyCodeSent ? (
              <Button
                type="button"
                variant="outline"
                className="h-11 w-full bg-white"
                disabled={resending || !email}
                onClick={handleSendVerificationCode}
              >
                {resending ? 'Sending...' : 'Send verification code'}
              </Button>
            ) : (
              <form className="space-y-3" onSubmit={handleVerifyEmail}>
                <p className="text-xs text-neutral-500">
                  Enter the 6-digit code sent to {email}.
                </p>
                <Input
                  id="login-verify-otp"
                  name="verifyOtp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  aria-invalid={Boolean(verifyError)}
                  className="h-11 bg-white text-center font-mono tracking-[0.3em]"
                  value={verifyCode}
                  onChange={(event) => {
                    setVerifyCode(
                      event.target.value.replace(/\D/g, '').slice(0, 6),
                    );
                    if (verifyError) setVerifyError('');
                  }}
                  autoFocus
                  disabled={verifyingEmail}
                  required
                />
                {verifyError && (
                  <p className="text-sm text-red-600" role="alert">
                    {verifyError}
                  </p>
                )}
                <Button
                  type="submit"
                  className="h-11 w-full bg-sky-600 hover:bg-sky-700"
                  disabled={verifyingEmail || verifyCode.length !== 6}
                >
                  {verifyingEmail ? 'Verifying...' : 'Verify email'}
                </Button>
                <button
                  type="button"
                  onClick={handleSendVerificationCode}
                  disabled={resending}
                  className="block w-full text-center text-sm text-sky-600 transition-colors hover:text-sky-700 disabled:opacity-60"
                >
                  {resending ? 'Sending...' : 'Resend code'}
                </button>
              </form>
            )}
          </div>
        )}

        {loginStep === 'twoFactor' && (
          <form className="space-y-4" onSubmit={handleTwoFactorSubmit}>
            <div className="space-y-2">
              <Label htmlFor="two-factor-code">
                {useRecoveryCode ? 'Recovery code' : 'Authentication code'}
              </Label>
              <Input
                id="two-factor-code"
                type="text"
                inputMode={useRecoveryCode ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                maxLength={useRecoveryCode ? 20 : 6}
                placeholder={useRecoveryCode ? 'Enter a recovery code' : '123456'}
                className="h-11 bg-white text-center font-mono tracking-[0.3em]"
                required
                autoFocus
                disabled={loading}
                value={twoFactorCode}
                onChange={(event) => setTwoFactorCode(event.target.value)}
              />
            </div>

            <Button
              type="submit"
              className="h-11 w-full bg-sky-600 hover:bg-sky-700"
              disabled={loading || !twoFactorCode.trim()}
            >
              {loading ? 'Verifying...' : 'Verify'}
            </Button>

            <button
              type="button"
              onClick={() => {
                setUseRecoveryCode((value) => !value);
                setTwoFactorCode('');
              }}
              className="w-full text-center text-sm text-neutral-500 transition-colors hover:text-neutral-900"
            >
              {useRecoveryCode
                ? 'Use an authenticator code instead'
                : 'Use a recovery code instead'}
            </button>

            <button
              type="button"
              onClick={() => resetTwoFactorStep()}
              className="w-full text-center text-sm text-neutral-500 transition-colors hover:text-neutral-900"
            >
              Back to sign in
            </button>
          </form>
        )}

        {loginStep === 'credentials' && googleEnabled && (
          <div className="space-y-4">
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
              className="h-11 w-full bg-white"
              onClick={() => {
                const returnTo =
                  typeof location.state?.from === 'string'
                    ? location.state.from
                    : sessionStorage.getItem('plotvista:returnTo') || '/';
                window.location.href = `/api/auth/google/start?returnTo=${encodeURIComponent(
                  returnTo,
                )}`;
              }}
            >
              <GoogleIcon />
              Continue with Google
            </Button>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-sm text-neutral-500">
          {"Don't have an account?"}{' '}
          <Link
            to="/signup"
            className="font-medium text-neutral-900 hover:underline"
          >
            {'Sign up'}
          </Link>
        </p>
      </div>
    </AuthLayout>
    </>
  );
}
