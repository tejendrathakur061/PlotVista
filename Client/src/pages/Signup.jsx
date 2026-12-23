import { useState } from 'react';
import { Link } from 'react-router';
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

export default function Signup() {
  const { showToast, dismissToast } = useToast();
  const googleEnabled = useFeatureFlag('enable_google_oauth');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    userName: '',
    email: '',
    password: '',
    role: 'buyer',
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissToast();
    setSuccess('');
    setLoading(true);

    try {
      const { data } = await api.post('/auth/signup', form);
      setSuccess(data.message || 'Signup successful. Please verify your email.');
      showToast({
        type: 'success',
        title: 'Account created',
        description:
          data.message || 'Check your email to verify your new account.',
      });
      setForm((current) => ({ ...current, password: '' }));
      setModalOpen(true);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Signup failed',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to create your account.',
      });
    } finally {
      setLoading(false);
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
      <div className="space-y-8">
        {/* Heading */}
        <div className="space-y-2">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Create your account
          </h1>
          <p className="text-sm text-neutral-500">
            Begin your journey to a better home.
          </p>
        </div>

        {/* Form */}
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="Jane Doe"
              className="h-11 bg-white"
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
              className="h-11 bg-white"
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
              className="h-11 bg-white"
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
                className="h-11 bg-white pr-10"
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
              className="h-11 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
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
            className="h-11 w-full bg-sky-600 hover:bg-sky-700"
            disabled={loading || Boolean(success)}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        {googleEnabled && (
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
              aria-labelledby="signup-verification-title"
              className="w-full max-w-md space-y-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-8 text-center shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="space-y-2">
                <h2
                  id="signup-verification-title"
                  className="font-serif text-3xl font-semibold text-neutral-900"
                >
                  Check your email
                </h2>
                <p className="text-sm text-neutral-500" role="status">
                  We sent a verification link to {form.email}. Open the link
                  to verify your email and complete your signup.
                </p>
              </div>

              <Button
                type="button"
                className="h-11 w-full bg-sky-600 hover:bg-sky-700"
                onClick={() => setModalOpen(false)}
              >
                Done
              </Button>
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
