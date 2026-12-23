import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useOutletContext } from 'react-router';
import {
  ArrowUpRight,
  Check,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import { getPropertyCoverPhoto } from '@/lib/propertyPhotoDisplay';
import BackButton from '@/components/shared/BackButton';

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
  withdrawn: 'bg-neutral-100 text-neutral-700',
  expired: 'bg-neutral-100 text-neutral-700',
  under_offer: 'bg-amber-50 text-amber-700',
  sold: 'bg-emerald-50 text-emerald-700',
  rented: 'bg-emerald-50 text-emerald-700',
};

const STATUS_LABELS = {
  draft: 'Draft',
  pending_review: 'Pending',
  active: 'Active',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
  under_offer: 'Under offer',
  sold: 'Sold',
  rented: 'Rented',
};

// The server decides which actions a stage allows; this only maps the label to
// its existing endpoint.
const ACTION_ENDPOINTS = {
  Withdraw: 'withdraw',
  Renew: 'reactivate',
};

// Copy shown in the confirmation dialog before a lifecycle action is sent.
const ACTION_CONFIRMATIONS = {
  Withdraw: {
    eyebrow: 'Confirm withdrawal',
    title: 'Withdraw this listing?',
    description: (property) =>
      `${property.title} will be hidden from buyers and marked Withdrawn. You can renew it later to make it active again.`,
    confirmLabel: 'Withdraw listing',
  },
  Renew: {
    eyebrow: 'Confirm renewal',
    title: 'Renew this listing?',
    description: (property) =>
      `${property.title} will become visible to buyers again with a fresh listing period.`,
    confirmLabel: 'Renew listing',
  },
};

const formatPrice = (price) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(price);

const formatDate = (value) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
    new Date(value),
  );

export default function MyListings() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [properties, setProperties] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [actionErrors, setActionErrors] = useState({});

  const loadListings = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/properties/me');
      if (!Array.isArray(data.properties)) {
        throw new Error('The server returned an invalid listings response.');
      }
      setProperties(data.properties);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load your listings.',
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'seller') return;
    loadListings();
  }, [user?.role, loadListings]);

  useEffect(() => {
    if (!pendingConfirmation || pendingAction) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPendingConfirmation(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingConfirmation, pendingAction]);

  const visibleProperties = useMemo(
    () =>
      filter === 'all'
        ? properties
        : properties.filter((property) => property.stage === filter),
    [filter, properties],
  );

  const handleAction = async (property, action) => {
    const endpoint = ACTION_ENDPOINTS[action];
    if (!endpoint || pendingAction) return;

    setPendingAction(`${property.id}:${action}`);
    setActionErrors((current) => ({ ...current, [property.id]: '' }));

    try {
      await api.post(`/properties/${property.id}/${endpoint}`);
      await loadListings({ silent: true });
      showToast({
        type: 'success',
        title: action === 'Renew' ? 'Listing renewed' : 'Listing withdrawn',
        description:
          action === 'Renew'
            ? `${property.title} is active again.`
            : `${property.title} is hidden from buyers until you renew it.`,
      });
    } catch (requestError) {
      setActionErrors((current) => ({
        ...current,
        [property.id]:
          requestError.response?.data?.message ||
          requestError.message ||
          `Unable to ${action.toLowerCase()} this listing.`,
      }));
    } finally {
      setPendingAction('');
    }
  };

  const confirmation = pendingConfirmation
    ? {
        ...pendingConfirmation,
        copy: ACTION_CONFIRMATIONS[pendingConfirmation.action],
        busy:
          pendingAction ===
          `${pendingConfirmation.property.id}:${pendingConfirmation.action}`,
      }
    : null;

  if (user?.role !== 'seller') return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              Seller workspace
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
              My listings
            </h1>
            <p className="text-sm text-neutral-500">
              Manage drafts and follow each listing through review.
            </p>
          </div>
          <Link to="/listings/new">
            <Button className="h-11 gap-2 rounded-full bg-sky-600 px-6 hover:bg-sky-700">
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
                    ? 'bg-sky-600 text-white'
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
          <p
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            role="alert"
          >
            {error}
          </p>
        ) : visibleProperties.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              {filter === 'all'
                ? 'No listings yet'
                : `No ${STATUS_LABELS[filter]} listings`}
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              {filter === 'all'
                ? 'Create a listing and it will appear here.'
                : 'Listings in this status will appear here.'}
            </p>
            {filter === 'all' && (
              <Link to="/listings/new" className="mt-5 inline-flex">
                <Button className="rounded-full bg-sky-600 px-6 hover:bg-sky-700">
                  Create your first listing
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleProperties.map((property) => {
              const coverPhoto = getPropertyCoverPhoto(property);
              const actions = Array.isArray(property.allowedActions)
                ? property.allowedActions
                : [];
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
                      <div className="flex h-full items-center justify-center text-sm text-neutral-500">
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
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-medium text-neutral-900">
                        {formatPrice(property.price)}
                      </p>
                      <p className="text-xs capitalize text-neutral-500">
                        {property.listingType} · {property.propertyType}
                      </p>
                    </div>
                    {property.stage === 'active' && property.expires_at && (
                      <p className="text-xs text-neutral-500">
                        Active until {formatDate(property.expires_at)}
                      </p>
                    )}
                    {property.stage === 'pending_review' && (
                      <p className="text-xs text-neutral-500">
                        Your listing is waiting for admin review.
                      </p>
                    )}
                    {actions.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {actions.map((action) => {
                          const isPending =
                            pendingAction === `${property.id}:${action}`;
                          return (
                            <button
                              key={action}
                              type="button"
                              onClick={() =>
                                setPendingConfirmation({ property, action })
                              }
                              disabled={Boolean(pendingAction)}
                              className={`inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                action === 'Renew'
                                  ? 'bg-sky-600 text-white hover:bg-sky-700'
                                  : 'border border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                              }`}
                            >
                              {isPending ? 'Working...' : action}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {actionErrors[property.id] && (
                      <p
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                      >
                        {actionErrors[property.id]}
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
      {confirmation && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !confirmation.busy) {
              setPendingConfirmation(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-listing-action-title"
            aria-describedby="confirm-listing-action-description"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-black/20 max-h-[90vh] overflow-y-auto"
          >
            <div className="px-6 pt-6 sm:px-8">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
                {confirmation.copy.eyebrow}
              </p>
              <h2
                id="confirm-listing-action-title"
                className="mt-4 font-serif text-2xl font-semibold text-neutral-900"
              >
                {confirmation.copy.title}
              </h2>
              <p
                id="confirm-listing-action-description"
                className="mt-2 text-sm leading-6 text-neutral-600"
              >
                {confirmation.copy.description(confirmation.property)}
              </p>
            </div>

            <div className="space-y-6 px-6 py-6 sm:px-8">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="truncate font-medium text-neutral-900">
                  {confirmation.property.title}
                </p>
                <p className="mt-1 truncate text-sm text-neutral-500">
                  {confirmation.property.location}
                </p>
                <p className="mt-3 text-sm font-medium text-neutral-700">
                  {formatPrice(confirmation.property.price)}
                </p>
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPendingConfirmation(null)}
                  disabled={confirmation.busy}
                  className="h-11 gap-2 rounded-full border-neutral-200 px-5"
                >
                  <X size={15} aria-hidden="true" />
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={async () => {
                    await handleAction(
                      confirmation.property,
                      confirmation.action,
                    );
                    setPendingConfirmation(null);
                  }}
                  disabled={confirmation.busy}
                  className="h-11 gap-2 rounded-full bg-sky-600 px-6 hover:bg-sky-700"
                >
                  {confirmation.busy ? (
                    <RefreshCw
                      size={15}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Check size={16} aria-hidden="true" />
                  )}
                  {confirmation.busy
                    ? 'Working...'
                    : confirmation.copy.confirmLabel}
                </Button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
