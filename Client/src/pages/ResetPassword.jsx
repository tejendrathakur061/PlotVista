import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Eye, EyeOff } from 'lucide-react';
import authImage from '@/assets/img 4.avif';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/components/layout/AuthLayout';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token');
  const { showToast, dismissToast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    token ? '' : 'Password reset token is missing.',
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      showToast({
        type: 'error',
        title: 'Reset link is missing',
        description: 'Request a new password reset link and try again.',
      });
    }
  }, [showToast, token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setError('');
    setMessage('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', {
        token,
        password,
      });
      setMessage(data.message);
      showToast({
        type: 'success',
        title: 'Password updated',
        description: data.message,
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Password reset failed',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to reset your password.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout image={authImage}>
      <div className="space-y-8">
        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Choose a new password
          </h1>
          <p className="text-sm text-neutral-500">
            Password must include uppercase, lowercase, a number, and a symbol.
          </p>
        </div>

        {token && !message && (
          <form className="space-y-4" onSubmit={handleSubmit}>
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

            <Button
              type="submit"
              className="h-11 w-full bg-neutral-900 hover:bg-neutral-800"
              disabled={loading}
            >
              {loading ? 'Updating password...' : 'Reset password'}
            </Button>
          </form>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        {(error || message) && (
          <p className="text-center text-sm text-neutral-500">
            <Link
              to="/login"
              className="font-medium text-neutral-900 hover:underline"
            >
              Return to sign in
            </Link>
          </p>
        )}
      </div>
    </AuthLayout>
  );
}
