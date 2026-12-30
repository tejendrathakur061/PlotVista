import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router';
import Footer from '@/components/layout/Footer';
import ReviewsSection from '@/components/reviews/ReviewsSection';
import ReviewStars from '@/components/reviews/ReviewStars';
import api from '@/lib/api';
import JsonLd from '@/components/shared/JsonLd';
import VerifiedAgentBadge from '@/components/shared/VerifiedAgentBadge';

export default function AgentProfile() {
  const { id } = useParams();
  const [agent, setAgent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get(`/agents/${id}`)
      .then(({ data }) => {
        if (!active) return;
        if (!data.success) throw new Error(data.message || 'Not found');
        setAgent(data.agent);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || e.message || 'Unable to load agent.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="min-h-screen bg-white">
      {agent && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'RealEstateAgent',
            name: agent.name || agent.userName,
            image: agent.avatarUrl || undefined,
            url: window.location.href,
          }}
        />
      )}
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-24 pt-28">
        <div className="mx-auto w-full max-w-[1200px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/agents" className="text-sm text-neutral-500 hover:text-neutral-900">
            ← Back to advisors
          </Link>
          <Link
            to={`/search?agent=${id}`}
            className="inline-flex h-9 items-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700"
          >
            View listings
          </Link>
        </div>
        {loading && <p className="mt-8 text-sm text-neutral-500">Loading…</p>}
        {error && <p className="mt-8 text-sm text-red-600">{error}</p>}
        {!loading && agent && (
          <>
            <header className="mt-6 flex items-center gap-4">
              {agent.avatarUrl && (
                <img src={agent.avatarUrl} alt="" className="size-16 rounded-full object-cover" />
              )}
              <div>
                <h1 className="flex items-center gap-2 font-serif text-3xl font-semibold text-neutral-900">
                  {agent.name || agent.userName || 'Advisor'}
                  <VerifiedAgentBadge verified={agent.isVerifiedAgent} />
                </h1>
                {agent.reviewSummary?.reviewCount > 0 && (
                  <div className="mt-1 flex items-center gap-2 text-sm text-neutral-600">
                    <ReviewStars value={Math.round(agent.reviewSummary.averageRating || 0)} />
                    <span className="font-medium text-neutral-900">
                      {(agent.reviewSummary.averageRating || 0).toFixed(1)}
                    </span>
                    <span>· {agent.reviewSummary.reviewCount} reviews</span>
                  </div>
                )}
              </div>
            </header>
            <ReviewsSection agentId={id} summary={agent.reviewSummary} />
          </>
        )}
              </div>
      </main>
      <Footer />
    </div>
  );
}