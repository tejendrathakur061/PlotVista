import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useOutletContext } from 'react-router';
import { ArrowUpRight, MapPin, Pencil, Plus } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { getPropertyCoverPhoto } from '@/lib/propertyPhotoDisplay';

const TABS = [
  { value: 'all', label: 'All listings' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_review', label: 'Pending' },
  { value: 'active', label: 'Active' },
];

const STATUS_STYLES = {
  draft: 'bg-neutral-100 text-neutral-700',
  pending_review: 'bg-amber-50 text-amber-700',
  active: 'bg-emerald-50 text-emerald-700',
};

const STATUS_LABELS = {
  draft: 'Draft',
  pending_review: 'Pending',
  active: 'Active',
};

const formatPrice = (price) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(price);

export default function MyListings() {
  const { user } = useOutletContext();
  const [properties, setProperties] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role !== 'seller') return undefined;
    let active = true;
    api
      .get('/properties/me')
      .then(({ data }) => {
        if (!Array.isArray(data.properties)) {
          throw new Error('The server returned an invalid listings response.');
        }
        if (active) {
          setProperties(data.properties);
          setError('');
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load your listings.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.role]);

  const visibleProperties = useMemo(
    () =>
      filter === 'all'
        ? properties
        : properties.filter((property) => property.stage === filter),
    [filter, properties],
  );

  if (user?.role !== 'seller') return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="mx-auto max-w-7xl px-6 pb-20 pt-32 lg:px-10">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
              Seller workspace
            </p>
            <h1 className="font-serif text-4xl font-semibold text-neutral-900">
              My listings
            </h1>
            <p className="text-sm text-neutral-500">
              Manage drafts and follow each listing through review.
            </p>
          </div>
          <Link to="/listings/new">
            <Button className="h-11 gap-2 rounded-full bg-neutral-900 px-6 hover:bg-neutral-800">
              <Plus size={16} aria-hidden="true" />
              Create listing
            </Button>
          </Link>
        </header>

        <div className="mb-6 flex flex-wrap gap-2 border-b border-neutral-200 pb-4">
          {TABS.map((tab) => {
            const count =
              tab.value === 'all'
                ? properties.length
                : properties.filter((property) => property.stage === tab.value)
                    .length;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                aria-pressed={filter === tab.value}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  filter === tab.value
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                }`}
              >
                {tab.label}
                <span className="ml-2 opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-neutral-500">
            Loading your listings...
          </p>
        ) : error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            {error}
          </p>
        ) : visibleProperties.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              {filter === 'all' ? 'No listings yet' : `No ${STATUS_LABELS[filter]} listings`}
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              {filter === 'all'
                ? 'Create a listing and it will appear here.'
                : 'Listings in this status will appear here.'}
            </p>
            {filter === 'all' && (
              <Link to="/listings/new" className="mt-5 inline-flex">
                <Button className="rounded-full bg-neutral-900 px-6 hover:bg-neutral-800">
                  Create your first listing
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleProperties.map((property) => {
              const coverPhoto = getPropertyCoverPhoto(property);
              return (
                <li
                  key={property.id}
                  className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
                >
                  <div className="relative aspect-16/10 bg-neutral-100">
                    {coverPhoto?.url ? (
                      <img
                        src={coverPhoto.url}
                        alt={property.title ? `${property.title} cover` : ''}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-neutral-400">
                        No photos yet
                      </div>
                    )}
                    <span
                      className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-medium ${
                        STATUS_STYLES[property.stage] || STATUS_STYLES.draft
                      }`}
                    >
                      {STATUS_LABELS[property.stage] || 'Draft'}
                    </span>
                  </div>
                  <div className="space-y-3 p-5">
                  <div>
                    <h2 className="line-clamp-1 font-serif text-xl font-semibold text-neutral-900">
                      {property.title}
                    </h2>
                    <p className="mt-1 flex items-center gap-1 text-sm text-neutral-500">
                      <MapPin size={14} aria-hidden="true" />
                      <span className="truncate">{property.location}</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-neutral-900">
                      {formatPrice(property.price)}
                    </p>
                    <p className="text-xs capitalize text-neutral-500">
                      {property.listingType} · {property.propertyType}
                    </p>
                  </div>
                  {property.stage === 'pending_review' && (
                    <p className="text-xs text-neutral-500">
                      Your listing is waiting for admin review.
                    </p>
                  )}
                  <Link
                    to={`/listings/${property.id}/edit`}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-neutral-300 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                  >
                    {property.stage === 'draft' ? (
                      <>
                        <Pencil size={15} aria-hidden="true" />
                        Continue draft
                      </>
                    ) : (
                      <>
                        <ArrowUpRight size={15} aria-hidden="true" />
                        Manage listing
                      </>
                    )}
                  </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
