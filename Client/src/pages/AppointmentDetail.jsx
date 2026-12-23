import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/shared/useToast';
import BackButton from '@/components/shared/BackButton';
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

  const backLink = (
    <BackButton to={backTo} label="Back to appointments" className="mb-4" />
  );

  if (loading) return <div className="p-6">{backLink}Loading appointment…</div>;
  if (error) return <div className="p-6 text-red-600">{backLink}{error}</div>;
  if (!appt) return <div className="p-6">{backLink}Appointment not found.</div>;

  const isBuyer = user?.id === (appt.buyerId?._id || appt.buyerId);

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-4">
      {backLink}
      <h1 className="text-2xl font-semibold">Appointment</h1>
      <p className="text-sm text-gray-600">Status: {appt.status}</p>
      <p>Listing: {appt.listingId?.title}</p>
      <p>Buyer: {appt.buyerId?.name}</p>
      <p>Agent: {appt.agentId?.name}</p>
      <p>Scheduled: {new Date(appt.scheduledAt).toLocaleString()}</p>
      <p>Mode: {appt.mode}</p>
      {appt.mode === 'virtual' ? (
        appt.videoLink ? <p>Video link: <a href={appt.videoLink} target="_blank" rel="noreferrer" className="text-blue-600 underline">{appt.videoLink}</a></p> : <p className="text-gray-500">Video link will be available once confirmed.</p>
      ) : (
        <p>Location: {appt.location || 'TBD'}</p>
      )}
      {appt.lateCancellation && <p className="text-xs text-amber-600">Late cancellation</p>}
      {isBuyer && appt.status === 'completed' && (
        <Link to={`/reviews/new?appointmentId=${id}`} className="inline-flex rounded-full bg-sky-600 px-4 py-1.5 text-sm text-white">
          Leave a review
        </Link>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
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
  );
}

