import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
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
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pb-24 pt-28">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">My reviews</h1>
        {loading && <p className="mt-6 text-sm text-neutral-500">Loading…</p>}
        {!loading && reviews.length === 0 && (
          <p className="mt-6 text-sm text-neutral-500">
            You have not left any reviews yet.{' '}
            <Link to="/appointments" className="underline">View appointments</Link>
          </p>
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