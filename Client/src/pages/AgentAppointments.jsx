import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Footer from '@/components/layout/Footer';
import EmptyState from '@/components/shared/EmptyState';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function AgentAppointments() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/appointments');
      setItems(data.appointments || []);
    } catch (e) {
      showToast({ type: 'error', title: 'Could not load', description: e.response?.data?.message || e.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = status ? items.filter((a) => a.status === status) : items;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex flex-1 flex-col pb-24 pt-28">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">Appointments</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-4 w-fit rounded border px-2 py-1 text-sm">
          <option value="">All</option>
          <option value="requested">Requested</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No show</option>
        </select>
        {loading ? (
          <p className="mt-6 text-sm text-neutral-500">Loading…</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No appointments yet"
            description="When a buyer requests a viewing on one of your listings, it appears here for you to confirm, reschedule or decline."
            actionLabel="View my listings"
            actionTo="/my-listings"
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={`No ${status.replace('_', ' ')} appointments`}
            description="No appointments match this status. Try another filter to see the rest."
            actionLabel="Show all appointments"
            onAction={() => setStatus('')}
          />
        ) : (
          <ul className="mt-6 space-y-3">
            {filtered.map((a) => (
              <li key={a._id} className="rounded-xl border border-neutral-200 p-4">
                <button onClick={() => navigate(`/appointments/${a._id}`)} className="min-w-0 break-words text-left">
                  <p className="font-medium">{a.listingId?.title || 'Listing'}</p>
                  <p className="text-xs text-neutral-500">{a.buyerId?.name || 'Buyer'} · {new Date(a.scheduledAt).toLocaleString()} · {a.status}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
