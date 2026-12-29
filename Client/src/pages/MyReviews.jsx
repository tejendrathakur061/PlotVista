import { useEffect, useState } from 'react';
import Footer from '@/components/layout/Footer';
import EmptyState from '@/components/shared/EmptyState';
import ReviewCard from '@/components/reviews/ReviewCard';
import { useAuth } from '@/components/AuthProvider';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function MyReviews() {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/reviews?reviewerId=${user._id}`);
      setReviews(data.reviews || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex flex-1 flex-col pb-24 pt-28">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">My reviews</h1>
        {loading && <p className="mt-6 text-sm text-neutral-500">Loading…</p>}
        {!loading && reviews.length === 0 && (
          <EmptyState
            title="No reviews yet"
            description="Complete a viewing from your appointments, then leave a review to help other buyers."
            actionLabel="View appointments"
            actionTo="/appointments"
          />
        )}
        <div className="mt-6 space-y-4">
          {reviews.map((review) => (
            <ReviewCard key={review._id || review.id} review={review} onUpdated={handleUpdated} />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}