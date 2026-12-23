import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import TrendChart from '@/components/agent/TrendChart';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';
import {
  formatNumber,
  formatRating,
  seriesTotal,
  stageNote,
  uniqueViewsMetric,
} from '@/lib/analyticsFormat';

const RANGES = ['7d', '30d', '90d'];
const PAGE_SIZE = 8;

const EMPTY_SUMMARY = {
  views: 0,
  uniqueViews: 0,
  saves: 0,
  inquiries: 0,
  appointmentRequests: 0,
  averageRating: null,
  reviewCount: 0,
};

const SORT_COLUMNS = [
  { key: 'views', label: 'Views', title: 'Listing detail page opens.' },
  { key: 'uniqueViews', label: 'Unique', title: 'One view per visitor per UTC day.' },
  { key: 'saves', label: 'Saves', title: 'Current saved count.' },
  { key: 'inquiries', label: 'Inquiries', title: 'Total inquiry threads.' },
  {
    key: 'appointmentRequests',
    label: 'Appointments',
    title: 'All appointment requests, including cancelled and declined.',
  },
  { key: 'reviewAverage', label: 'Rating', title: 'Average of published reviews.' },
];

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

function SortIcon({ active, direction }) {
  if (!active) return <ArrowUpDown size={12} aria-hidden="true" />;
  return direction === 'asc' ? (
    <ArrowUp size={12} aria-hidden="true" />
  ) : (
    <ArrowDown size={12} aria-hidden="true" />
  );
}

export default function AgentAnalytics() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [listings, setListings] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [listingsError, setListingsError] = useState('');
  const [listingsRefresh, setListingsRefresh] = useState(0);

  const [range, setRange] = useState('30d');
  const [trends, setTrends] = useState(null);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsError, setTrendsError] = useState('');
  const [trendsRefresh, setTrendsRefresh] = useState(0);

  const [sort, setSort] = useState({ key: 'views', direction: 'desc' });
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (user?.role !== 'seller' && user?.role !== 'admin') return undefined;
    let active = true;
    setListingsLoading(true);
    setListingsError('');
    api
      .get('/agent/analytics/listings', {
        params: {
          page,
          limit: PAGE_SIZE,
          sort: sort.key,
          order: sort.direction,
        },
      })
      .then(({ data }) => {
        if (!active) return;
        setListings(data.items || []);
        setSummary(data.summary || EMPTY_SUMMARY);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 0);
        setListingsLoaded(true);
      })
      .catch((error) => {
        if (!active) return;
        const message =
          error.response?.data?.message ||
          error.message ||
          'Unable to load analytics.';
        setListingsError(message);
        showToast({
          type: 'error',
          title: 'Could not load analytics',
          description: message,
        });
      })
      .finally(() => {
        if (active) setListingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.role, sort.key, sort.direction, page, listingsRefresh]);

  useEffect(() => {
    if (user?.role !== 'seller' && user?.role !== 'admin') return undefined;
    let active = true;
    setTrendsLoading(true);
    setTrendsError('');
    api
      .get('/agent/analytics/trends', { params: { range } })
      .then(({ data }) => {
        if (active) setTrends(data);
      })
      .catch((error) => {
        if (!active) return;
        setTrendsError(
          error.response?.data?.message ||
            error.message ||
            'Unable to load trends.',
        );
      })
      .finally(() => {
        if (active) setTrendsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.role, range, trendsRefresh]);

  if (user?.role !== 'seller' && user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pt-28">
          <BackButton to="/" label="Back" className="mb-6" />
          <p className="text-sm text-neutral-500">Agent access required.</p>
        </main>
      </div>
    );
  }

  const toggleSort = (key) => {
    setPage(1);
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'desc' },
    );
  };

  const safePage = Math.max(1, Math.min(page, Math.max(1, totalPages)));
  const viewsByDay = trends?.viewsByDay || [];
  const savesByDay = trends?.savesByDay || [];
  const inquiriesByDay = trends?.inquiriesByDay || [];
  const appointmentsByDay = trends?.appointmentsByDay || [];
  const hasUniqueFallback = listings.some(
    (listing) => uniqueViewsMetric(listing).fallback,
  );
  const initialLoading = listingsLoading && !listingsLoaded;
  const initialError = listingsError && !listingsLoaded;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <header className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              Agent analytics
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
              Your listings, at a glance
            </h1>
            <p className="mt-3 text-sm text-neutral-500">
              Track interest, conversations, and visits across your active and
              past listings.
            </p>
          </header>

          <div
            className="flex items-center gap-2"
            role="group"
            aria-label="Trend range"
          >
            {RANGES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setRange(option)}
                aria-pressed={range === option}
                className={`h-9 rounded-full border px-4 text-xs font-medium transition-colors ${
                  range === option
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-900'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {initialLoading ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[0, 1, 2, 3, 4].map((placeholder) => (
              <div
                key={placeholder}
                className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-50"
              />
            ))}
          </div>
        ) : initialError ? (
          <div className="mt-10 rounded-2xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
            <p>{listingsError}</p>
            <button
              type="button"
              onClick={() => setListingsRefresh((value) => value + 1)}
              className="mt-4 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
            >
              Try again
            </button>
          </div>
        ) : listingsLoaded && total === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              No listings yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
              Publish your first listing to see views, saves, inquiries, and
              appointment trends here.
            </p>
            <Link
              to="/listings/new"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
            >
              Create a listing
            </Link>
          </div>
        ) : (
          <>
            <section className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <MetricCard
                label="Total views"
                value={formatNumber(summary.views)}
                hint="Detail page opens"
                title="Views count each open of the listing detail page. Search cards do not count."
              />
              <MetricCard
                label="Total saves"
                value={formatNumber(summary.saves)}
                hint="Currently saved"
                title="Current saved count. Unsaved listings are excluded."
              />
              <MetricCard
                label="Total inquiries"
                value={formatNumber(summary.inquiries)}
                hint="All inquiry threads"
                title="Total inquiry threads across your listings."
              />
              <MetricCard
                label="Total appointments"
                value={formatNumber(summary.appointmentRequests)}
                hint="All requests"
                title="All appointment requests, including cancelled and declined."
              />
              <MetricCard
                label="Average rating"
                value={
                  summary.averageRating == null
                    ? '—'
                    : `${Number(summary.averageRating).toFixed(1)} / 5`
                }
                hint="Published reviews"
                title="Average rating across published reviews."
              />
            </section>

            <p className="mt-3 text-xs leading-relaxed text-neutral-500">
              Views count listing detail page opens. Unique views count one
              view per visitor per UTC day. Withdrawn listings keep their
              historical analytics.
            </p>

            <section className="mt-14">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                    Last {range}
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-neutral-900">
                    Activity trends
                  </h2>
                </div>
              </div>

              {trendsLoading ? (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[0, 1, 2, 3].map((placeholder) => (
                    <div
                      key={placeholder}
                      className="h-44 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-50"
                    />
                  ))}
                </div>
              ) : trendsError ? (
                <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 text-sm text-neutral-600">
                  <p>{trendsError}</p>
                  <button
                    type="button"
                    onClick={() => setTrendsRefresh((value) => value + 1)}
                    className="mt-3 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <TrendChart
                    title="Views"
                    data={viewsByDay}
                    total={seriesTotal(viewsByDay)}
                  />
                  <TrendChart
                    title="Saves"
                    data={savesByDay}
                    total={seriesTotal(savesByDay)}
                  />
                  <TrendChart
                    title="Inquiries"
                    data={inquiriesByDay}
                    total={seriesTotal(inquiriesByDay)}
                  />
                  <TrendChart
                    title="Appointments"
                    data={appointmentsByDay}
                    total={seriesTotal(appointmentsByDay)}
                  />
                </div>
              )}
            </section>

            <section className="mt-14">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
                    Listings
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-neutral-900">
                    Performance by listing
                  </h2>
                </div>
                <p className="text-xs text-neutral-500">
                  Select a row to view its benchmark.
                </p>
              </div>

              {listingsError && listingsLoaded && (
                <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
                  <p>{listingsError}</p>
                  <button
                    type="button"
                    onClick={() => setListingsRefresh((value) => value + 1)}
                    className="mt-3 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                  >
                    Try again
                  </button>
                </div>
              )}

              <div className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200 bg-neutral-50/60">
                        <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
                          Listing
                        </th>
                        {SORT_COLUMNS.map((column) => (
                          <th
                            key={column.key}
                            title={column.title}
                            className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500"
                          >
                            <button
                              type="button"
                              onClick={() => toggleSort(column.key)}
                              className="inline-flex items-center gap-1 transition-colors hover:text-neutral-900"
                            >
                              {column.label}
                              <SortIcon
                                active={sort.key === column.key}
                                direction={sort.direction}
                              />
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {listingsLoading ? (
                        [0, 1, 2, 3].map((placeholder) => (
                          <tr
                            key={placeholder}
                            className="border-b border-neutral-100 last:border-b-0"
                          >
                            <td className="px-5 py-4" colSpan={7}>
                              <div className="h-5 w-full animate-pulse rounded bg-neutral-100" />
                            </td>
                          </tr>
                        ))
                      ) : listings.length === 0 ? (
                        <tr>
                          <td
                            className="px-5 py-10 text-center text-sm text-neutral-500"
                            colSpan={7}
                          >
                            No listings on this page.
                          </td>
                        </tr>
                      ) : (
                        listings.map((listing) => {
                          const unique = uniqueViewsMetric(listing);
                          return (
                            <tr
                              key={listing.listingId}
                              tabIndex={0}
                              role="button"
                              onClick={() =>
                                navigate(
                                  `/agent/analytics/listings/${listing.listingId}`,
                                )
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault();
                                  navigate(
                                    `/agent/analytics/listings/${listing.listingId}`,
                                  );
                                }
                              }}
                              className="cursor-pointer border-b border-neutral-100 transition-colors last:border-b-0 hover:bg-neutral-50 focus:bg-neutral-50 focus:outline-none"
                            >
                              <td className="px-5 py-4">
                                <p className="line-clamp-1 font-medium text-neutral-900">
                                  {listing.title || 'Untitled listing'}
                                </p>
                                <p className="mt-1 text-xs capitalize text-neutral-500">
                                  {stageNote(listing.stage)}
                                </p>
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-neutral-700">
                                {formatNumber(listing.views)}
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-neutral-700">
                                <span
                                  title={
                                    unique.fallback
                                      ? 'Unique session tracking is unavailable. Showing total views.'
                                      : 'One view per visitor per UTC day.'
                                  }
                                >
                                  {formatNumber(unique.value)}
                                  {unique.fallback ? '*' : ''}
                                </span>
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-neutral-700">
                                {formatNumber(listing.saves)}
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-neutral-700">
                                {formatNumber(listing.inquiries)}
                              </td>
                              <td className="px-4 py-4 text-right tabular-nums text-neutral-700">
                                {formatNumber(listing.appointmentRequests)}
                              </td>
                              <td className="px-5 py-4 text-right tabular-nums text-neutral-700">
                                {formatRating(
                                  listing.reviewAverage,
                                  listing.reviewCount,
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {hasUniqueFallback && (
                  <p className="border-t border-neutral-100 px-5 py-3 text-xs text-neutral-500">
                    * Unique session tracking is unavailable for this listing.
                    Showing total views instead.
                  </p>
                )}

                {totalPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 px-5 py-3">
                    <button
                      type="button"
                      disabled={safePage <= 1 || listingsLoading}
                      onClick={() => setPage((value) => Math.max(1, value - 1))}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-neutral-200 px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                      Previous
                    </button>
                    <p className="text-xs text-neutral-500">
                      Page {safePage} of {totalPages}
                    </p>
                    <button
                      type="button"
                      disabled={safePage >= totalPages || listingsLoading}
                      onClick={() =>
                        setPage((value) => Math.min(totalPages, value + 1))
                      }
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-neutral-200 px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
