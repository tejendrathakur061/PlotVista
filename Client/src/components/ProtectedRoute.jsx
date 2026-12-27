import { useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import api from '@/lib/api';
import Seo from '@/components/shared/Seo';

export default function ProtectedRoute() {
  const [status, setStatus] = useState('checking');
  const [attempt, setAttempt] = useState(0);
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;

    api
      .get('/auth/me', { timeout: 8000 })
      .then(({ data }) => {
        if (!active) return;
        if (!data?.user) {
          setStatus('error');
          return;
        }
        setUser(data.user);
        setStatus('authenticated');
      })
      .catch((error) => {
        if (!active) return;
        setUser(null);
        setStatus(error.response?.status === 401 ? 'unauthenticated' : 'error');
      });

    return () => {
      active = false;
    };
  }, [attempt]);

  if (status === 'checking') {
    return (
      <main id="main-content" className="flex min-h-screen items-center justify-center">
        <p role="status">Checking your session...</p>
      </main>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/30 px-4 backdrop-blur-sm">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-sky-50 text-sky-600">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </div>
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            Login required
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            To view this page or use this feature, you need to log in.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              to="/login"
              className={buttonVariants({
                className: 'h-11 rounded-full bg-sky-600 px-6 hover:bg-sky-700',
              })}
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className={buttonVariants({
                variant: 'outline',
                className: 'h-11 rounded-full px-6',
              })}
            >
              Sign up
            </Link>
          </div>
          <Link
            to="/"
            className="mt-5 inline-block text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Continue without login
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <main id="main-content" className="flex min-h-screen items-center justify-center px-6">
        <div className="space-y-4 text-center">
          <p role="alert">
            Could not verify your session. Check that the backend is running
            and try again.
          </p>
          <Button
            type="button"
            onClick={() => {
              setStatus('checking');
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </div>
      </main>
    );
  }

  return (
    <>
      <Seo
        title="Private area — PropVista"
        description="Private area."
        robots="noindex, nofollow"
      />
      <Outlet context={{ user, setUser }} />
    </>
  );
}
