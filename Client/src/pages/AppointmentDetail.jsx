import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/shared/useToast';
import BackButton from '@/components/shared/BackButton';
import EmptyState from '@/components/shared/EmptyState';
import Footer from '@/components/layout/Footer';
import api from '@/lib/api';

export default function AppointmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [appt, setAppt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [declineReason, setDeclineReason] = useState('');

  const load = async () => {
    try {
      const { data } = await api.get(`/appointments/${id}`);
      setAppt(data.appointment);
    } catch (e) {
      setError(e?.response?.data?.message || 'Unable to load appointment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const act = async (fn) => {
    try {
      await fn();
      await load();
    } catch (e) {
      showToast({ type: 'error', title: 'Action failed', description: e.response?.data?.message || e.message });
    }
  };

  const isAgent = user?.role === 'seller' || user?.role === 'admin';
  const backTo = isAgent ? '/agent/appointments' : '/appointments';
  const userId = user?.id ?? user?._id ?? null;

  const backLink = (
    <BackButton to={backTo} label="Back to appointments" className="mb-4" />
  );

  if (loading || error || !appt) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex flex-1 flex-col pb-24 pt-28">
        <div className="mx-auto w-full max-w-4xl">
          {backLink}
          {loading ? (
            <p className="text-sm text-neutral-500">Loading appointment…</p>
          ) : error ? (
            <EmptyState
              title="Appointment unavailable"
              description={error}
              actionLabel="Back to appointments"
              actionTo={backTo}
            />
          ) : (
            <EmptyState
              title="Appointment not found"
              description="This appointment may have been removed, or it is not shared with your account."
              actionLabel="Back to appointments"
              actionTo={backTo}
            />
          )}
                </div>
      </main>
        <Footer />
      </div>
    );
  }

  const isBuyer = userId === String(appt.buyerId?._id || appt.buyerId);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex-1 pb-24 pt-28">
        <div className="mx-auto w-full max-w-4xl">
        {backLink}
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">Appointment</h1>
        <p className="mt-2 text-sm text-gray-600">Status: {appt.status}</p>
        <div className="mt-6 space-y-2 rounded-2xl border border-neutral-200 bg-white p-6 text-sm text-neutral-700 shadow-sm">
          <p><span className="text-neutral-500">Listing:</span> {appt.listingId?.title}</p>
          <p><span className="text-neutral-500">Buyer:</span> {appt.buyerId?.name}</p>
          <p><span className="text-neutral-500">Agent:</span> {appt.agentId?.name}</p>
          <p><span className="text-neutral-500">Scheduled:</span> {new Date(appt.scheduledAt).toLocaleString()}</p>
          <p><span className="text-neutral-500">Mode:</span> {appt.mode}</p>
          {appt.mode === 'virtual' ? (
            appt.videoLink ? <p>Video link: <a href={appt.videoLink} target="_blank" rel="noreferrer" className="text-blue-600 underline">{appt.videoLink}</a></p> : <p className="text-gray-500">Video link will be available once confirmed.</p>
          ) : (
            <p><span className="text-neutral-500">Location:</span> {appt.location || 'TBD'}</p>
          )}
          {appt.lateCancellation && <p className="text-xs text-amber-600">Late cancellation</p>}
          {isBuyer && appt.status === 'completed' && (
            <Link to={`/reviews/new?appointmentId=${id}`} className="mt-2 inline-flex rounded-full bg-sky-600 px-4 py-1.5 text-sm text-white">
              Leave a review
            </Link>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {isAgent && appt.status === 'requested' && (
            <>
              <button onClick={() => act(() => api.post(`/appointments/${id}/confirm`))} className="rounded-full bg-sky-600 px-4 py-1.5 text-sm text-white">Confirm</button>
              <div className="flex gap-2">
                <input value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} placeholder="Decline reason" className="rounded border px-2 py-1 text-sm" />
                <button onClick={() => act(() => api.post(`/appointments/${id}/decline`, { reason: declineReason }))} className="rounded-full border px-4 py-1.5 text-sm">Decline</button>
              </div>
            </>
          )}
          {isAgent && ['requested', 'confirmed'].includes(appt.status) && (
            <button onClick={() => {
              const v = window.prompt('New date/time (ISO)');
              if (v) act(() => api.post(`/appointments/${id}/reschedule`, { newScheduledAt: v }));
            }} className="rounded-full border px-4 py-1.5 text-sm">Reschedule</button>
          )}
          {isAgent && appt.status === 'confirmed' && (
            <>
              <button onClick={() => act(() => api.post(`/appointments/${id}/complete`))} className="rounded-full border px-4 py-1.5 text-sm">Complete</button>
              <button onClick={() => act(() => api.post(`/appointments/${id}/no-show`))} className="rounded-full border px-4 py-1.5 text-sm">No-show</button>
            </>
          )}
          {(isBuyer || isAgent) && ['requested', 'confirmed'].includes(appt.status) && (
            <button onClick={() => act(() => api.post(`/appointments/${id}/cancel`, { reason: 'Cancelled' }))} className="rounded-full border border-red-300 px-4 py-1.5 text-sm text-red-600">Cancel</button>
          )}
        </div>
              </div>
      </main>
      <Footer />
    </div>
  );
}
