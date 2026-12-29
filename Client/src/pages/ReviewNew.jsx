import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router';
import Footer from '@/components/layout/Footer';
import ReviewStars from '@/components/reviews/ReviewStars';
import BackButton from '@/components/shared/BackButton';
import { useToast } from '@/components/shared/useToast';
import { useAuth } from '@/components/AuthProvider';
import api from '@/lib/api';

export default function ReviewNew() {
  const [searchParams] = useSearchParams();
  const appointmentId = searchParams.get('appointmentId');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!appointmentId) {
      setError('Missing appointmentId.');
      setLoading(false);
      return;
    }
    let active = true;
    api
      .get(`/appointments/${appointmentId}`)
      .then(({ data }) => {
        if (!active) return;
        if (!data.success) throw new Error(data.message || 'Not found');
        setAppointment(data.appointment);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || e.message || 'Unable to load appointment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appointmentId]);

  const listing = appointment?.listingId;
  const agent = appointment?.agentId;
  const listingId = listing?._id || listing;
  const appointmentDate = appointment?.scheduledAt
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(appointment.scheduledAt))
    : '';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      await api.post('/reviews', {
        appointmentId,
        rating,
        body: body.trim(),
      });
      showToast({ type: 'success', title: 'Review submitted' });
      if (listingId) navigate(`/listings/${listingId}`);
      else navigate('/appointments');
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not submit',
        description: requestError.response?.data?.message || requestError.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-white">
        <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-24 text-center">
        <div className="mx-auto w-full max-w-2xl">
          <p className="text-sm text-neutral-500">Please log in to leave a review.</p>
                </div>
      </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-24 pt-28">
        <div className="mx-auto w-full max-w-2xl">
        <BackButton to="/my-reviews" label="Back" className="mb-4" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">Leave a review</h1>
        {loading && <p className="mt-6 text-sm text-neutral-500">Loading…</p>}
        {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
        {!loading && appointment && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <p className="text-sm font-medium text-neutral-900">{listing?.title || 'Listing'}</p>
              <p className="text-xs text-neutral-500">
                {agent?.name || 'Agent'} · {appointmentDate}
              </p>
            </div>
            {appointment.status !== 'completed' && (
              <p className="text-sm text-amber-600">
                This appointment is not completed yet, so a review cannot be submitted.
              </p>
            )}
            <div>
              <label className="text-sm font-medium text-neutral-700">Rating</label>
              <div className="mt-2">
                <ReviewStars value={rating} onChange={setRating} size={24} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-neutral-700">Your review</label>
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={2000}
                rows={5}
                required
                placeholder="Share your experience…"
                className="mt-2 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
              <p className="mt-1 text-xs text-neutral-500">{body.trim().length}/2000</p>
            </div>
            <button
              type="submit"
              disabled={submitting || !body.trim() || appointment.status !== 'completed'}
              className="h-11 rounded-full bg-sky-600 px-6 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : 'Submit review'}
            </button>
          </form>
        )}
              </div>
      </main>
      <Footer />
    </div>
  );
}