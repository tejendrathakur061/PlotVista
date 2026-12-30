import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Building2, MapPin, Star } from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';
import EmptyState from '@/components/shared/EmptyState';
import VerifiedAgentBadge from '@/components/shared/VerifiedAgentBadge';
import api from '@/lib/api';

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function Agents() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/agents')
      .then(({ data }) => {
        if (!active) return;
        setAgents(data.agents || []);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || 'Unable to load advisors.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-6 pb-20 pt-32 sm:px-8 lg:px-12"
      >
        <div className="mx-auto w-full max-w-[1200px]">
        <BackButton to="/" label="Back to home" className="mb-6" />
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Advisors</p>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
            Meet the advisors behind PlotVista.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-neutral-500">
            Trusted local experts who know their markets inside out.
          </p>
        </div>

        {loading ? (
          <ul
            className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
            aria-busy="true"
            aria-label="Loading advisors"
          >
            {[0, 1, 2, 3].map((item) => (
              <li
                key={item}
                className="rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm"
              >
                <div className="mx-auto h-20 w-20 animate-pulse rounded-full bg-neutral-100" />
                <div className="mx-auto mt-4 h-5 w-32 animate-pulse rounded bg-neutral-100" />
                <div className="mx-auto mt-2 h-4 w-24 animate-pulse rounded bg-neutral-100" />
                <div className="mx-auto mt-2 h-4 w-28 animate-pulse rounded bg-neutral-100" />
              </li>
            ))}
          </ul>
        ) : error ? (
          <div className="mt-10 rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm text-red-800">
            {error}
          </div>
        ) : agents.length === 0 ? (
          <EmptyState
            title="No advisors yet"
            description="Verified advisors will appear here as soon as they publish their first listing."
            actionLabel="Browse listings"
            actionTo="/search"
          />
        ) : (
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {agents.map((advisor) => {
              const rating = advisor.reviewSummary?.averageRating;
              const reviewCount = advisor.reviewSummary?.reviewCount || 0;
              return (
                <li
                  key={advisor.id}
                  className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm transition-shadow hover:shadow-md"
                >
                  {advisor.avatarUrl ? (
                    <img
                      src={advisor.avatarUrl}
                      alt={advisor.name}
                      className="mx-auto h-20 w-20 rounded-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-neutral-100 font-serif text-xl font-semibold text-neutral-700">
                      {initials(advisor.name)}
                    </span>
                  )}
                  <h2 className="mt-4 flex flex-wrap items-center justify-center gap-1.5 font-serif text-lg font-semibold text-neutral-900">
                    {advisor.name}
                    {advisor.isVerifiedAgent && <VerifiedAgentBadge verified compact />}
                  </h2>
                  {advisor.agencyName && (
                    <p className="mt-0.5 flex items-center justify-center gap-1 text-xs text-neutral-500">
                      <Building2 size={12} aria-hidden="true" /> {advisor.agencyName}
                    </p>
                  )}
                  {advisor.location && (
                    <p className="mt-1 flex items-center justify-center gap-1 text-sm text-neutral-500">
                      <MapPin size={14} aria-hidden="true" /> {advisor.location}
                    </p>
                  )}
                  {advisor.specialty && (
                    <p className="mt-1 text-xs text-neutral-500">{advisor.specialty}</p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
                    {reviewCount > 0 ? (
                      <span className="flex items-center gap-1">
                        <Star
                          size={14}
                          className="fill-amber-400 text-amber-400"
                          aria-hidden="true"
                        />
                        <span className="font-medium text-neutral-900">
                          {(rating || 0).toFixed(1)}
                        </span>
                        <span className="text-neutral-500">
                          ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-500">No reviews yet</span>
                    )}
                    <span className="text-xs text-neutral-500">
                      {advisor.activeListings}{' '}
                      {advisor.activeListings === 1 ? 'listing' : 'listings'}
                    </span>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-center gap-2 pt-4">
                    <Link
                      to={`/agents/${advisor.id}`}
                      className="inline-flex h-9 items-center rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                    >
                      View profile
                    </Link>
                    <Link
                      to={`/search?agent=${advisor.id}`}
                      className="inline-flex h-9 items-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700"
                    >
                      View listings
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
