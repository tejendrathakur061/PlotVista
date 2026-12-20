import { useEffect, useState } from 'react';
import ReviewCard from './ReviewCard';
import ReviewStars from './ReviewStars';
import api from '@/lib/api';

export default function ReviewsSection({ listingId, agentId, summary }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (listingId) params.set('listingId', listingId);
      if (agentId) params.set('agentId', agentId);
      const { data } = await api.get(`/reviews?${params.toString()}`);
      setReviews(data.reviews || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId, agentId]);

  const handleUpdated = (updated) => {
    if (!updated) return;
    if (updated.status === 'removed') {
      setReviews((prev) => prev.filter((r) => (r._id || r.id) !== (updated._id || updated.id)));
    } else {
      setReviews((prev) =>
        prev.map((r) => ((r._id || r.id) === (updated._id || updated.id) ? updated : r)),
      );
    }
  };

  const avg = summary?.averageRating;
  const count = summary?.reviewCount ?? reviews.length;

  return (
    <section className="mt-10">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">Reviews</h2>
        {count > 0 && (
          <p className="text-sm text-neutral-500">
            {avg != null ? `${avg.toFixed(1)} · ` : ''}
            {count} review{count === 1 ? '' : 's'}
          </p>
        )}
      </div>
      {avg != null && count > 0 && (
        <div className="mt-2 flex items-center gap-2">
          <ReviewStars value={Math.round(avg)} />
          <span className="text-sm font-medium text-neutral-900">{avg.toFixed(1)}</span>
        </div>
      )}

      {loading && <p className="mt-4 text-sm text-neutral-500">Loading reviews…</p>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!loading && !error && reviews.length === 0 && (
        <p className="mt-4 text-sm text-neutral-500">No reviews yet.</p>
      )}
      <div className="mt-4 space-y-4">
        {reviews.map((review) => (
          <ReviewCard
            key={review._id || review.id}
            review={review}
            onUpdated={handleUpdated}
          />
        ))}
      </div>
    </section>
  );
}