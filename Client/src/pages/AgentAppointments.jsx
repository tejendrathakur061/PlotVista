import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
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
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 pb-24 pt-28">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">Appointments</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-4 rounded border px-2 py-1 text-sm">
          <option value="">All</option>
          <option value="requested">Requested</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No show</option>
        </select>
        {loading && <p className="mt-6 text-sm text-neutral-500">Loading…</p>}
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
      </main>
      <Footer />
    </div>
  );
}

