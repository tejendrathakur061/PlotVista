import { useState } from 'react';
import { Link } from 'react-router';
import authImage from '@/assets/img 4.avif';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/components/layout/AuthLayout';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function ForgotPassword() {
  const { showToast, dismissToast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setSentMessage('');
    setLoading(true);

    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSentMessage(data.message);
      showToast({
        type: 'success',
        title: 'Reset link requested',
        description: data.message,
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not send reset link',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to send a password reset email.',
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
            Reset your password
          </h1>
          <p className="text-sm text-neutral-500">
            Enter your email and we’ll send you a reset link.
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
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
              disabled={loading || Boolean(sentMessage)}
            />
          </div>

          <Button
            type="submit"
            className="h-11 w-full bg-neutral-900 hover:bg-neutral-800"
            disabled={loading || Boolean(sentMessage)}
          >
            {loading ? 'Sending...' : 'Send reset link'}
          </Button>
          {sentMessage && (
            <p className="text-sm text-neutral-600" role="status">
              {sentMessage}
            </p>
          )}
        </form>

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
    </AuthLayout>
  );
}
