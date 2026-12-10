import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import authImage from '@/assets/img 4.avif';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/components/layout/AuthLayout';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function Login() {
  const navigate = useNavigate();
  const { refresh: refreshAuth } = useAuth();
  const { showToast, dismissToast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);

  const handleResendVerification = async () => {
    dismissToast();
    setResending(true);

    try {
      const { data } = await api.post('/auth/resend-verification', { email });
      showToast({
        type: 'success',
        title: 'Verification email sent',
        description: data.message,
      });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not resend email',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to resend the verification email.',
      });
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setNeedsVerification(false);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    setEmail(formData.get('email'));

    try {
      await api.post('/auth/login', {
        email: formData.get('email'),
        password: formData.get('password'),
      });
      showToast({
        type: 'success',
        title: 'Welcome back',
        description: 'You are signed in successfully.',
      });
      await refreshAuth();
      navigate('/', {
        replace: true,
        state: { sellerVerificationPromptId: Date.now() },
      });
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

  return (
    <AuthLayout image={authImage}>
      <div className="space-y-8">
        {/* Heading */}
        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Welcome back
          </h1>
          <p className="text-sm text-neutral-500">
            Sign in to continue your property journey.
          </p>
        </div>

        {/* Form */}
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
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
              <Label htmlFor="password">Password</Label>
              <Link
                to="/forgot-password"
                className="text-xs text-neutral-500 transition-colors hover:text-neutral-900"
              >
                Forgot password?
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
            className="h-11 w-full bg-neutral-900 hover:bg-neutral-800"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </Button>
          {needsVerification && (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full bg-white"
              disabled={resending || !email}
              onClick={handleResendVerification}
            >
              {resending ? 'Sending...' : 'Resend verification email'}
            </Button>
          )}
        </form>

        {/* Footer */}
        <p className="text-center text-sm text-neutral-500">
          Don't have an account?{' '}
          <Link
            to="/signup"
            className="font-medium text-neutral-900 hover:underline"
          >
            Sign up
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
