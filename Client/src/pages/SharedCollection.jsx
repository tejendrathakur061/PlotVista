import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Lock } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ListingResultCard from '@/components/search/ListingResultCard';
import BackButton from '@/components/shared/BackButton';
import api from '@/lib/api';

/**
 * Public shared collection page: /collections/:shareToken
 *
 * No sign-in is needed. The server returns only Active listings and no owner
 * details. A revoked, private, or unknown token answers 404, and the page shows
 * the "no longer available" message. The listing cards use the Phase 1 card.
 */
export default function SharedCollection() {
  const { shareToken } = useParams();
  const [state, setState] = useState({
    key: null,
    status: 'loading',
    collection: null,
    items: [],
    unavailable: false,
    error: '',
  });

  useEffect(() => {
    let active = true;

    api
      .get(`/collections/share/${encodeURIComponent(shareToken)}`)
      .then(({ data }) => {
        if (!active) return;
        setState({
          key: shareToken,
          status: 'ready',
          collection: data.collection || null,
          items: data.items || [],
          unavailable: false,
          error: '',
        });
      })
      .catch((error) => {
        if (!active) return;
        const notFound = error.response?.status === 404;
        setState({
          key: shareToken,
          status: 'ready',
          collection: null,
          items: [],
          unavailable: notFound,
          error: notFound
            ? ''
            : error.response?.data?.message ||
              'Unable to load this shared collection.',
        });
      });

    return () => {
      active = false;
    };
  }, [shareToken]);

  const loading = state.key !== shareToken || state.status === 'loading';
  const collection = loading ? null : state.collection;
  const items = loading ? [] : state.items;
  const unavailable = !loading && state.unavailable;
  const error = loading ? '' : state.error;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back to home" className="mb-6" />
        {loading && (
          <p role="status" className="py-24 text-center text-sm text-neutral-500">
            Loading shared collection…
          </p>
        )}

        {unavailable && (
          <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-neutral-100 text-neutral-500">
              <Lock size={20} aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-serif text-3xl font-semibold text-neutral-900">
              This shared collection is no longer available
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-neutral-500">
              The owner may have made it private again, or the link is not
              correct.
            </p>
            <Link
              to="/search"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
            >
              Browse live listings
            </Link>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mx-auto mt-8 max-w-lg rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {!loading && collection && (
          <>
            <header className="border-b border-neutral-200 pb-8">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                Shared collection
              </p>
              <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-neutral-900 sm:text-5xl">
                {collection.name}
              </h1>
              <p className="mt-3 text-sm text-neutral-500">
                {items.length} {items.length === 1 ? 'home' : 'homes'} · A
                hand-picked list of live listings on PlotVista.
              </p>
            </header>

            {items.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  No homes are available right now
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                  The listings in this collection are no longer live. Check
                  back later or browse other homes.
                </p>
                <Link
                  to="/search"
                  className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
                >
                  Browse live listings
                </Link>
              </div>
            ) : (
              <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((listing) => (
                  <ListingResultCard key={listing.id} listing={listing} />
                ))}
              </ul>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
