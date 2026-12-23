import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const STATUSES = ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'];

function relativeTime(value) {
  if (!value) return '';
  const now = Date.now();
  const then = new Date(value).getTime();
  const abs = Math.abs(Math.round((then - now) / 1000));
  if (abs < 60) return 'just now';
  if (abs < 3600) return `${Math.round(abs / 60)} min ago`;
  if (abs < 86400) return `${Math.round(abs / 3600)} h ago`;
  return new Date(value).toLocaleDateString();
}

export default function AgentLeads() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [stages, setStages] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/agent/leads/pipeline');
      setStages(data.stages || []);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not load leads',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'seller' || user?.role === 'admin') load();
  }, [user?.role]);

  const changeStatus = async (inquiryId, status) => {
    try {
      await api.patch(`/inquiries/${inquiryId}/lead-status`, { status });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not update status',
        description: error.response?.data?.message || error.message,
      });
    }
  };

  if (user?.role !== 'seller' && user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pt-28">
          <BackButton to="/" label="Back" className="mb-6" />
          <p className="text-sm text-neutral-500">Agent access required.</p>
        </main>
      </div>
    );
  }

  const byStatus = Object.fromEntries(stages.map((s) => [s.status, s]));

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">
          Lead pipeline
        </h1>
        {loading && <p className="mt-6 text-sm text-neutral-500">Loading…</p>}
        {!loading && stages.every((s) => (s.leads || []).length === 0) && (
          <p className="mt-6 text-sm text-neutral-500">No leads yet.</p>
        )}
        {!loading && !stages.every((s) => (s.leads || []).length === 0) && (
          <div className="mt-6 grid gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {STATUSES.map((status) => {
              const stage = byStatus[status] || { count: 0, leads: [] };
              return (
                <section
                  key={status}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-700">
                      {status}
                    </h2>
                    <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] font-semibold text-neutral-700">
                      {stage.count}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {stage.leads.map((lead) => (
                      <li
                        key={lead.inquiryId}
                        className="rounded-xl border border-neutral-200 bg-white p-3 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => navigate(`/agent/messages/${lead.inquiryId}`)}
                          className="block w-full text-left"
                        >
                          <p className="font-medium text-neutral-900">{lead.buyerName}</p>
                          <p className="text-xs text-neutral-500">
                            {lead.listingTitle}
                            {lead.listingStage && lead.listingStage !== 'active' && (
                              <span className="ml-1 text-neutral-500">
                                (Listing withdrawn)
                              </span>
                            )}
                          </p>
                          <p className="mt-1 truncate text-xs text-neutral-600">
                            {lead.lastMessagePreview || 'No messages yet'}
                          </p>
                          <p className="mt-1 text-[10px] text-neutral-500">
                            {relativeTime(lead.lastMessageAt)}
                            {lead.unreadCount > 0 && ` · ${lead.unreadCount} unread`}
                          </p>
                        </button>
                        <select
                          value={lead.leadStatus || status}
                          onChange={(e) => changeStatus(lead.inquiryId, e.target.value)}
                          className="mt-2 w-full rounded border border-neutral-300 px-2 py-1 text-xs"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
