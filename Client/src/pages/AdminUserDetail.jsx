import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams, useOutletContext } from 'react-router';
import api from '@/lib/api';

export default function AdminUserDetail() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: response } = await api.get(`/admin/users/${id}`);
      setData(response);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load user.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const u = data?.user;
  const verification = data?.verification;
  const decisions = data?.decisions || [];

  const promptReason = (label) => window.prompt(`${label} reason (required):`);

  const ban = async () => {
    const reason = promptReason('Ban');
    if (!reason) return;
    setActing(true);
    try {
      await api.post(`/admin/users/${id}/ban`, { reason });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Action failed.');
    } finally {
      setActing(false);
    }
  };

  const suspend = async () => {
    const reason = promptReason('Suspend');
    if (!reason) return;
    const expiresAt = window.prompt('Expiry date (ISO, future):');
    if (!expiresAt) return;
    setActing(true);
    try {
      await api.post(`/admin/users/${id}/suspend`, { reason, expiresAt });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Action failed.');
    } finally {
      setActing(false);
    }
  };

  const reactivate = async () => {
    const reason = promptReason('Reactivate');
    if (!reason) return;
    setActing(true);
    try {
      await api.post(`/admin/users/${id}/reactivate`, { reason });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Action failed.');
    } finally {
      setActing(false);
    }
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <button type="button" onClick={() => navigate('/admin/users')} className="text-sm text-neutral-600 underline">← Back to users</button>
      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : !u ? (
        <p className="mt-8 text-sm text-neutral-500">User not found.</p>
      ) : (
        <>
          <h1 className="mt-4 font-serif text-3xl font-semibold text-neutral-900">{u.name || u.userName}</h1>
          <p className="mt-2 text-sm text-neutral-500">{u.email}</p>

          <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Account</p>
            <p className="mt-2 text-sm">Role: {u.role}</p>
            <p className="text-sm">Status: {u.accountStatus}</p>
            {u.statusReason && <p className="text-sm">Reason: {u.statusReason}</p>}
            {u.statusExpiresAt && <p className="text-sm">Expires: {new Date(u.statusExpiresAt).toLocaleString()}</p>}
            <p className="text-sm">Created: {new Date(u.createdAt).toLocaleString()}</p>
          </section>

          {u.role === 'seller' && (
            <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Seller verification</p>
              <p className="mt-2 text-sm">Status: {verification?.status || 'none'}</p>
              {verification?.rejectionReason && <p className="text-sm">Reason: {verification.rejectionReason}</p>}
            </section>
          )}

          <section className="mt-6 flex flex-wrap gap-2">
            <button type="button" disabled={acting} onClick={ban} className="h-9 rounded-full bg-red-600 px-4 text-xs font-medium text-white disabled:opacity-60">Ban</button>
            <button type="button" disabled={acting} onClick={suspend} className="h-9 rounded-full bg-amber-600 px-4 text-xs font-medium text-white disabled:opacity-60">Suspend</button>
            <button type="button" disabled={acting} onClick={reactivate} className="h-9 rounded-full bg-sky-600 px-4 text-xs font-medium text-white disabled:opacity-60">Reactivate</button>
          </section>

          <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Action history</p>
            {decisions.length === 0 ? (
              <p className="mt-2 text-sm text-neutral-500">No decisions.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {decisions.map((d) => (
                  <li key={d._id} className="text-sm">
                    <span className="text-neutral-500">{new Date(d.createdAt).toLocaleString()}</span>{' '}
                    <span className="font-medium">{d.action}</span>{' '}
                    {d.note && <span className="text-neutral-600">— {d.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}