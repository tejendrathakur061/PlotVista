import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router';
import { Button } from '@/components/ui/button';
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
    return <Navigate to="/login" replace />;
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
