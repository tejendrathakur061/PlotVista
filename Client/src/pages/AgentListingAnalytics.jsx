import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import api from '@/lib/api';
import {
  formatNumber,
  formatRating,
  ordinal,
  stageNote,
  uniqueViewsMetric,
} from '@/lib/analyticsFormat';

function MetricCard({ label, value, hint, title }) {
  return (
    <div
      className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
      title={title}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
        {label}
      </p>
      <p className="mt-3 font-serif text-3xl font-semibold text-neutral-900">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

function BenchmarkRow({ label, yours, median, percentile, unit }) {
  return (
    <li className="flex flex-col gap-1 border-t border-neutral-200 py-3 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
        {label}
      </span>
      <span className="text-sm text-neutral-700">
        Your listing: {formatNumber(yours)} {unit} · Similar listings median:{' '}
        {formatNumber(median)} · You are in the {ordinal(percentile)} percentile
      </span>
    </li>
  );
}

export default function AgentListingAnalytics() {
  const { id } = useParams();
  const { user } = useOutletContext();
  const [listing, setListing] = useState(null);
  const [benchmark, setBenchmark] = useState(null);
  const [benchmarkError, setBenchmarkError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role !== 'seller' && user?.role !== 'admin') return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setBenchmarkError('');
    Promise.allSettled([
      api.get(`/agent/analytics/listings/${id}`),
      api.get(`/agent/analytics/listings/${id}/benchmark`),
    ])
      .then(([listingResult, benchmarkResult]) => {
        if (!active) return;
        if (listingResult.status === 'fulfilled') {
          setListing(listingResult.value.data.listing || null);
        } else {
          const requestError = listingResult.reason;
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              'Unable to load listing analytics.',
          );
        }
        if (benchmarkResult.status === 'fulfilled') {
          setBenchmark(benchmarkResult.value.data || null);
        } else {
          const requestError = benchmarkResult.reason;
          setBenchmark(null);
          setBenchmarkError(
            requestError?.response?.data?.message ||
              requestError?.message ||
              'Benchmark data is unavailable right now.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, user?.role]);

  if (user?.role !== 'seller' && user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pt-28">
          <p className="text-sm text-neutral-500">Agent access required.</p>
        </main>
      </div>
    );
  }

  const unique = listing ? uniqueViewsMetric(listing) : null;
  const rating = listing
    ? formatRating(listing.reviewAverage, listing.reviewCount)
    : '—';

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-28">
        <Link
          to="/agent/analytics"
          className="inline-flex items-center gap-2 text-sm text-neutral-500 transition-colors hover:text-neutral-900"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to analytics
        </Link>

        {loading ? (
          <div className="mt-8 space-y-4">
            <div className="h-4 w-32 animate-pulse rounded bg-neutral-100" />
            <div className="h-10 w-2/3 animate-pulse rounded bg-neutral-100" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((placeholder) => (
                <div
                  key={placeholder}
                  className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-50"
                />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="mt-8 rounded-2xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
            <p>{error}</p>
            <Link
              to="/agent/analytics"
              className="mt-4 inline-flex h-9 items-center rounded-full border border-neutral-300 bg-white px-4 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              Return to dashboard
            </Link>
          </div>
        ) : !listing ? (
          <div className="mt-8 rounded-2xl border border-dashed border-neutral-300 px-6 py-14 text-center">
            <h1 className="font-serif text-2xl font-semibold text-neutral-900">
              Listing not found
            </h1>
            <p className="mt-2 text-sm text-neutral-500">
              This listing may have been removed or is not available to you.
            </p>
          </div>
        ) : (
          <>
            <header className="mt-6">
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                Listing analytics
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                {listing.title || 'Untitled listing'}
              </h1>
              <p className="mt-2 text-sm capitalize text-neutral-500">
                {stageNote(listing.stage)}
              </p>
              {listing.stage && listing.stage !== 'active' && (
                <p className="mt-3 max-w-xl rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs leading-relaxed text-neutral-500">
                  This listing is {listing.stage}. These analytics show
                  historical data.
                </p>
              )}
            </header>

            <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <MetricCard
                label="Views"
                value={formatNumber(listing.views)}
                hint="Detail page opens"
                title="Views count each open of the listing detail page."
              />
              <MetricCard
                label={unique.label}
                value={formatNumber(unique.value)}
                hint={
                  unique.fallback
                    ? 'Unique session tracking unavailable; showing total views'
                    : 'One view per visitor per UTC day'
                }
                title="Unique views count one view per visitor per UTC day."
              />
              <MetricCard
                label="Saves"
                value={formatNumber(listing.saves)}
                hint="Currently saved"
                title="Current saved count. Unsaved listings are excluded."
              />
              <MetricCard
                label="Inquiries"
                value={formatNumber(listing.inquiries)}
                hint="All inquiry threads"
                title="Total inquiry threads on this listing."
              />
              <MetricCard
                label="Appointment requests"
                value={formatNumber(listing.appointmentRequests)}
                hint="All requests"
                title="All appointment requests, including cancelled and declined."
              />
              <MetricCard
                label="Rating"
                value={rating}
                hint="Published reviews"
                title="Average rating across published reviews."
              />
            </section>

            <section className="mt-10 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                    Benchmark
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-neutral-900">
                    How this listing compares
                  </h2>
                </div>
                {benchmark?.available && (
                  <p className="text-xs text-neutral-500">
                    Based on {benchmark.benchmark.sampleSize} similar active
                    listings
                  </p>
                )}
              </div>

              {benchmarkError ? (
                <p className="mt-5 max-w-xl text-sm text-neutral-500">
                  {benchmarkError}
                </p>
              ) : !benchmark?.available ? (
                <p className="mt-5 max-w-xl text-sm text-neutral-500">
                  {benchmark?.reason ||
                    'Not enough similar listings to compare yet.'}{' '}
                  A benchmark will appear when at least 5 similar active
                  listings are available.
                </p>
              ) : (
                <ul className="mt-5">
                  <BenchmarkRow
                    label="Views"
                    yours={benchmark.thisListing.views}
                    median={benchmark.benchmark.medianViews}
                    percentile={benchmark.comparison.viewsPercentile}
                    unit="views"
                  />
                  <BenchmarkRow
                    label="Saves"
                    yours={benchmark.thisListing.saves}
                    median={benchmark.benchmark.medianSaves}
                    percentile={benchmark.comparison.savesPercentile}
                    unit="saves"
                  />
                  <BenchmarkRow
                    label="Inquiries"
                    yours={benchmark.thisListing.inquiries}
                    median={benchmark.benchmark.medianInquiries}
                    percentile={benchmark.comparison.inquiriesPercentile}
                    unit="inquiries"
                  />
                  <BenchmarkRow
                    label="Appointments"
                    yours={benchmark.thisListing.appointmentRequests}
                    median={benchmark.benchmark.medianAppointmentRequests}
                    percentile={
                      benchmark.comparison.appointmentRequestsPercentile
                    }
                    unit="requests"
                  />
                </ul>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
