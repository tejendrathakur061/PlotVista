import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useOutletContext } from 'react-router';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function AdminUsers() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: pageSize };
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;
      if (search) params.search = search;
      const { data } = await api.get('/admin/users', { params });
      setUsers(Array.isArray(data.users) ? data.users : []);
      setTotal(data.total || 0);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, statusFilter, search]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">Users</h1>
      <p className="mt-2 text-sm text-neutral-500">Manage user accounts.</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
          <option value="">All roles</option>
          <option value="buyer">Buyer</option>
          <option value="seller">Seller</option>
          <option value="admin">Admin</option>
        </select>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="banned">Banned</option>
        </select>
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search email/name" className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
      </div>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : users.length === 0 ? (
        <p className="mt-8 text-sm text-neutral-500">No users.</p>
      ) : (
        <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-neutral-500">
              <th className="py-2">Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Verified</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className="border-t border-neutral-100 cursor-pointer hover:bg-neutral-50" onClick={() => navigate(`/admin/users/${u._id}`)}>
                <td className="py-2">{u.name || u.userName}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{u.accountStatus}</td>
                <td>{u.role === 'seller' ? '-' : '-'}</td>
                <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="h-9 rounded-full border border-neutral-300 px-4 text-xs disabled:opacity-60">Prev</button>
        <span className="text-sm text-neutral-500">Page {page} of {totalPages}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="h-9 rounded-full border border-neutral-300 px-4 text-xs disabled:opacity-60">Next</button>
      </div>
    </main>
  );
}