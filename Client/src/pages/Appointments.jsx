import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function Appointments() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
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

  const cancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return;
    try {
      await api.post(`/appointments/${id}/cancel`, { reason: 'Buyer cancelled' });
      await load();
    } catch (e) {
      showToast({ type: 'error', title: 'Could not cancel', description: e.response?.data?.message || e.message });
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 pb-24 pt-28">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">My appointments</h1>
        {loading && <p className="mt-6 text-sm text-neutral-500">Loading…</p>}
        <ul className="mt-6 space-y-3">
          {items.map((a) => (
            <li key={a._id} className="rounded-xl border border-neutral-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button onClick={() => navigate(`/appointments/${a._id}`)} className="min-w-0 text-left">
                  <p className="font-medium">{a.listingId?.title || 'Listing'}</p>
                  <p className="text-xs text-neutral-500">{new Date(a.scheduledAt).toLocaleString()} · {a.status}</p>
                </button>
                {['requested', 'confirmed'].includes(a.status) && (
                  <button onClick={() => cancel(a._id)} className="shrink-0 text-sm text-red-600">Cancel</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}

