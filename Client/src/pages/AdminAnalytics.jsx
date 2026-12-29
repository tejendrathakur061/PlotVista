import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const ranges = ['7d', '30d', '90d'];

function Shimmer({ className = '' }) {
  return <div className={`pv-shimmer rounded ${className}`} aria-hidden="true" />;
}

function AnalyticsSkeleton() {
  return (
    <div role="status" aria-label="Loading analytics" className="space-y-8">
      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <Shimmer className="h-3 w-24" />
            <Shimmer className="mt-3 h-8 w-20" />
            <Shimmer className="mt-3 h-3 w-40 max-w-full" />
            <Shimmer className="mt-2 h-3 w-48 max-w-full" />
            <Shimmer className="mt-2 h-3 w-44 max-w-full" />
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <Shimmer className="h-3 w-28" />
        <div className="mt-4 grid grid-cols-3 gap-3 md:grid-cols-6">
          {Array.from({ length: 6 }, (_, bar) => (
            <div key={bar} className="flex flex-col items-center gap-2">
              <Shimmer className="h-24 w-8" />
              <Shimmer className="h-3 w-16" />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((panel) => (
          <div
            key={panel}
            className="rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <Shimmer className="h-3 w-36" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }, (_, row) => (
                <div key={row}>
                  <div className="flex justify-between gap-4">
                    <Shimmer className="h-3 w-28" />
                    <Shimmer className="h-3 w-8" />
                  </div>
                  <Shimmer className="mt-2 h-2 w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <Shimmer className="h-3 w-28" />
        <div className="mt-4 space-y-3">
          {Array.from({ length: 4 }, (_, row) => (
            <div key={row} className="grid grid-cols-5 gap-4">
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-full" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function AdminAnalytics() {
  const { user } = useOutletContext();
  const [since, setSince] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: response } = await api.get('/admin/analytics/overview', { params: { since } });
      setData(response);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [since]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const listings = data?.listings || {};
  const agents = data?.agents || {};
  const leads = data?.leads || {};
  const search = data?.search || {};
  const popular = data?.popular || {};

  const maxTypeCount = Math.max(1, ...(popular.topPropertyTypes || []).map((r) => r.count || 0));

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">Analytics</h1>
          <p className="mt-2 text-sm text-neutral-500">Platform overview (Phase 1 metrics).</p>
        </div>
        <select value={since} onChange={(e) => setSince(e.target.value)} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
          {ranges.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      {loading ? (
        <AnalyticsSkeleton />
      ) : (
        <>
          <section className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Listings</p>
              <p className="mt-2 text-2xl font-semibold">{listings.total ?? 0}</p>
              <p className="text-xs text-neutral-500">Active now: {listings.activeNow ?? 0}</p>
              <p className="text-xs text-neutral-500">Created 7d/30d: {listings.createdLast7d ?? 0} / {listings.createdLast30d ?? 0}</p>
              <p className="text-xs text-neutral-500">Activated 7d/30d: {listings.activatedLast7d ?? 0} / {listings.activatedLast30d ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Agents</p>
              <p className="mt-2 text-2xl font-semibold">{agents.total ?? 0}</p>
              <p className="text-xs text-neutral-500">Active 30d: {agents.activeLast30d ?? 0}</p>
              <p className="text-xs text-neutral-500">Verified: {agents.verifiedNow ?? 0}</p>
              <p className="text-xs text-neutral-500">Pending verification: {agents.pendingVerification ?? 0}</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Leads</p>
              <p className="mt-2 text-2xl font-semibold">{leads.totalInquiries ?? 0}</p>
              <p className="text-xs text-neutral-500">Searches: {search.totalSearches ?? 0} (not tracked)</p>
              <p className="text-xs text-neutral-500">Search-to-inquiry (views proxy): {((search.searchToInquiryRate || 0) * 100).toFixed(2)}%</p>
            </div>
          </section>

          <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Lead funnel</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs md:grid-cols-6">
              {Object.entries(leads.funnelByStatus || {}).map(([status, count]) => (
                <div key={status}>
                  <div className="mx-auto h-24 w-8 rounded bg-neutral-100">
                    <div className="w-full rounded bg-sky-600" style={{ height: `${Math.min(100, (count || 0) * 10)}%`, marginTop: 'auto' }} />
                  </div>
                  <p className="mt-2">{status}</p>
                  <p className="font-medium">{count}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Top property types</p>
              <div className="mt-4 space-y-2">
                {(popular.topPropertyTypes || []).map((row) => (
                  <div key={row.propertyType}>
                    <div className="flex justify-between text-xs">
                      <span>{row.propertyType}</span>
                      <span>{row.count}</span>
                    </div>
                    <div className="h-2 rounded bg-neutral-100">
                      <div className="h-2 rounded bg-sky-600" style={{ width: `${(row.count / maxTypeCount) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Top locations</p>
              <ul className="mt-4 space-y-1 text-sm">
                {(popular.topLocations || []).map((row) => (
                  <li key={row.location} className="flex justify-between">
                    <span className="truncate">{row.location}</span>
                    <span className="text-neutral-500">{row.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Top listings</p>
            <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-neutral-500">
                  <th className="py-2">Title</th>
                  <th>Views</th>
                  <th>Inquiries</th>
                  <th>Saves</th>
                  <th>Appointments</th>
                </tr>
              </thead>
              <tbody>
                {(data.topListings || []).map((row) => (
                  <tr key={row.listingId} className="border-t border-neutral-100">
                    <td className="py-2">{row.title || row.listingId}</td>
                    <td>{row.views}</td>
                    <td>{row.inquiries}</td>
                    <td>{row.saves}</td>
                    <td>{row.appointmentRequests}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Top agents</p>
            <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="text-left text-neutral-500">
                  <th className="py-2">Name</th>
                  <th>Listings</th>
                  <th>Leads closed</th>
                  <th>Review avg</th>
                </tr>
              </thead>
              <tbody>
                {(data.topAgents || []).map((row) => (
                  <tr key={row.agentId} className="border-t border-neutral-100">
                    <td className="py-2">{row.name || row.agentId}</td>
                    <td>{row.listings}</td>
                    <td>{row.leadsClosed}</td>
                    <td>{row.reviewAvg ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Gaps</p>
            <ul className="mt-2 list-disc pl-5 text-sm text-neutral-600">
              {(data.gaps || []).map((g) => <li key={g}>{g}</li>)}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}