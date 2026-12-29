import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { Check, MapPin, RefreshCw, ShieldCheck, X } from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import { getPropertyDisplayPhotos } from '@/lib/propertyPhotoDisplay';

const formatPrice = (price) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(price);

// The server derives which actions a stage allows; this maps the label to its
// existing central-transition endpoint.
const LIVE_ACTION_ENDPOINTS = {
  'Move to Under Offer': 'under-offer',
  'Mark Sold': 'sold',
  'Mark Rented': 'rented',
  'Back to Active': 'reactivate',
};

const LIVE_STATUS_LABELS = {
  active: 'Active',
  under_offer: 'Under offer',
};

export default function AdminListings() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [approvingId, setApprovingId] = useState('');
  const [pendingApproval, setPendingApproval] = useState(null);
  const [liveProperties, setLiveProperties] = useState([]);
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveError, setLiveError] = useState('');
  const [pendingStageChange, setPendingStageChange] = useState(null);
  const [stageChangeLoading, setStageChangeLoading] = useState(false);
  const [stageActionErrors, setStageActionErrors] = useState({});
  const [scamOnly, setScamOnly] = useState(false);

  const loadPending = async () => {
    try {
      const { data } = await api.get('/properties/admin/pending');
      if (!Array.isArray(data.properties)) {
        throw new Error('The server returned an invalid listings response.');
      }
      setError('');
      setProperties(data.properties);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load pending listings.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadLive = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLiveLoading(true);
    try {
      const { data } = await api.get('/properties/admin/live');
      if (!Array.isArray(data.properties)) {
        throw new Error('The server returned an invalid listings response.');
      }
      setLiveProperties(data.properties);
      setLiveError('');
    } catch (requestError) {
      setLiveError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load live listings.',
      );
    } finally {
      if (!silent) setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    let active = true;
    const fetchPending = async () => {
      try {
        const { data } = await api.get('/properties/admin/pending');
        if (!Array.isArray(data.properties)) {
          throw new Error('The server returned an invalid listings response.');
        }
        if (active) {
          setError('');
          setProperties(data.properties);
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              'Unable to load pending listings.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchPending();
    loadLive();
    return () => {
      active = false;
    };
  }, [user?.role, loadLive]);

  useEffect(() => {
    if (!pendingApproval || approvingId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setPendingApproval(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingApproval, approvingId]);

  const handleApprove = async () => {
    if (!pendingApproval) return;
    const property = pendingApproval;
    setApprovingId(property.id);
    try {
      const { data } = await api.patch(
        `/properties/${property.id}/approve`,
      );
      setProperties((current) =>
        current.filter((item) => item.id !== property.id),
      );
      setPendingApproval(null);
      if (data.notificationSent === false) {
        showToast({
          type: 'error',
          title: 'Listing approved, but email was not sent',
          description:
            data.message ||
            'The listing is active, but the seller could not be notified.',
        });
      } else {
        showToast({
          type: 'success',
          title: 'Listing approved',
          description: `${property.title} is now active. The seller has been notified.`,
        });
      }
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not approve listing',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to approve this listing.',
      });
    } finally {
      setApprovingId('');
    }
  };

  const handleStageChange = async () => {
    if (!pendingStageChange || stageChangeLoading) return;
    const { property, action } = pendingStageChange;
    const endpoint = LIVE_ACTION_ENDPOINTS[action];
    if (!endpoint) return;

    setStageChangeLoading(true);
    setStageActionErrors((current) => ({ ...current, [property.id]: '' }));

    try {
      await api.post(`/properties/${property.id}/${endpoint}`);
      setPendingStageChange(null);
      await loadLive({ silent: true });
      showToast({
        type: 'success',
        title: `${action} successful`,
        description: `${property.title} moved to the ${action === 'Move to Under Offer' ? 'under offer' : action === 'Back to Active' ? 'active' : action === 'Mark Sold' ? 'sold' : 'rented'} stage.`,
      });
    } catch (requestError) {
      setStageActionErrors((current) => ({
        ...current,
        [property.id]:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to change this listing stage.',
      }));
      setPendingStageChange(null);
    } finally {
      setStageChangeLoading(false);
    }
  };

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-white">
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-20 pt-32">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              Admin workspace
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
              Pending listings
            </h1>
            <p className="text-sm text-neutral-500">
              Review seller submissions before they become visible.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={refreshing || loading}
            onClick={() => {
              setRefreshing(true);
              loadPending();
              loadLive();
            }}
            className="h-10 gap-2 rounded-full px-4"
          >
            <RefreshCw
              size={15}
              className={refreshing ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </header>

        {loading ? (
          <p className="py-12 text-center text-sm text-neutral-500">
            Loading pending listings...
          </p>
        ) : error ? (
          <div
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            role="alert"
          >
            <p>{error}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRefreshing(true);
                loadPending();
              }}
              className="mt-3"
            >
              Try again
            </Button>
          </div>
        ) : (scamOnly ? properties.filter((p) => p.scamFlagged) : properties).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              No pending listings
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              New seller submissions will appear here for review.
            </p>
          </div>
        ) : (
          <>
          <div className="mb-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScamOnly((v) => !v)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                scamOnly
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-neutral-300 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              {scamOnly ? 'Showing scam-flagged only' : 'Flagged by scam heuristics'}
            </button>
          </div>
          <ul className="space-y-6">
            {(scamOnly ? properties.filter((p) => p.scamFlagged) : properties).map((property) => {
              const photos = getPropertyDisplayPhotos(property);
              return (
                <li
                  key={property.id}
                  className="grid gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:grid-cols-[minmax(0,1fr)_18rem] lg:p-7"
                >
                <div className="space-y-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                        {property.title}
                      </h2>
                      <p className="mt-1 flex items-center gap-1 text-sm text-neutral-500">
                        <MapPin size={14} aria-hidden="true" />
                        {property.location}
                      </p>
                    </div>
                    <span className="inline-flex w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                      Pending review
                    </span>
                  </div>

                  <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <dt className="text-neutral-500">Seller</dt>
                      <dd className="mt-1 font-medium text-neutral-900">
                        {property.seller?.name || 'Unknown seller'}
                      </dd>
                      {property.seller?.email && (
                        <dd className="text-neutral-600">
                          {property.seller.email}
                        </dd>
                      )}
                    </div>
                    <div>
                      <dt className="text-neutral-500">Price</dt>
                      <dd className="mt-1 font-medium text-neutral-900">
                        {formatPrice(property.price)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Property</dt>
                      <dd className="mt-1 capitalize text-neutral-900">
                        {property.propertyType} · {property.listingType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Agent</dt>
                      <dd className="mt-1 text-neutral-900">
                        {property.agentName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-neutral-500">Submitted</dt>
                      <dd className="mt-1 text-neutral-900">
                        {property.createdAt
                          ? new Intl.DateTimeFormat(undefined, {
                              dateStyle: 'medium',
                            }).format(new Date(property.createdAt))
                          : '—'}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          Number(property.completenessScore) >= 80
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        Completeness: {Number(property.completenessScore) || 0}%
                      </span>
                      {property.profanityFlagged ? (
                        <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                          Profanity flagged
                          {property.profanityReason
                            ? `: ${property.profanityReason}`
                            : ''}
                        </span>
                      ) : (
                        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">
                          No flagged words
                        </span>
                      )}
                      {property.scamFlagged ? (
                        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                          Scam flagged
                          {property.scamFlagReason
                            ? `: ${property.scamFlagReason}`
                            : ''}
                        </span>
                      ) : (
                        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">
                          Not scam-flagged
                        </span>
                      )}
                    </div>
                    {Array.isArray(property.completenessMissing) &&
                    property.completenessMissing.length > 0 ? (
                      <p className="text-neutral-600">
                        Missing: {property.completenessMissing.join(', ')}
                      </p>
                    ) : (
                      <p className="text-neutral-600">All listing details present.</p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-neutral-900">
                      Description
                    </h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-neutral-600">
                      {property.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      onClick={() => setPendingApproval(property)}
                      disabled={approvingId !== ''}
                      className="h-10 gap-2 rounded-full bg-sky-600 px-5 hover:bg-sky-700"
                    >
                      <Check size={16} aria-hidden="true" />
                      {approvingId === property.id
                        ? 'Approving...'
                        : 'Approve listing'}
                    </Button>
                  </div>
                </div>

                  <div className="grid grid-cols-2 gap-3 self-start">
                    {photos.length ? (
                    photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.thumbnailUrl || photo.cardUrl || photo.url}
                        alt={photo.isCover ? 'Cover photo' : ''}
                        loading="lazy"
                        decoding="async"
                        width="400"
                        height="300"
                        className="aspect-4/3 w-full min-w-0 rounded-xl bg-neutral-100 object-cover"
                      />
                    ))
                  ) : (
                    <div className="col-span-2 flex aspect-4/3 w-full items-center justify-center rounded-xl bg-neutral-100 text-sm text-neutral-500">
                      No listing photos
                    </div>
                  )}
                  </div>
                </li>
              );
            })}
          </ul>
          </>
        )}

        <section className="mt-16" aria-labelledby="live-listings-heading">
          <header className="mb-6 space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              Live pipeline
            </p>
            <h2
              id="live-listings-heading"
              className="font-serif text-2xl font-semibold text-neutral-900"
            >
              Active and under offer
            </h2>
            <p className="text-sm text-neutral-500">
              Move active listings under offer, then record the outcome. Sold
              and rented are only available from Under Offer.
            </p>
          </header>

          {liveLoading ? (
            <p className="py-8 text-center text-sm text-neutral-500">
              Loading live listings...
            </p>
          ) : liveError ? (
            <div
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              role="alert"
            >
              <p>{liveError}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => loadLive()}
                className="mt-3"
              >
                Try again
              </Button>
            </div>
          ) : liveProperties.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-neutral-300 px-6 py-10 text-center text-sm text-neutral-500">
              No active or under-offer listings right now.
            </p>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {liveProperties.map((property) => {
                const photos = getPropertyDisplayPhotos(property);
                const cover = photos[0];
                const actions = Array.isArray(property.allowedActions)
                  ? property.allowedActions
                  : [];
                return (
                  <li
                    key={property.id}
                    className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
                  >
                    <div className="relative aspect-16/10 bg-neutral-100">
                      {cover?.url ? (
                        <img
                          src={cover.url}
                          alt={property.title ? `${property.title} cover` : ''}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                          No listing photos
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-neutral-900">
                        {LIVE_STATUS_LABELS[property.stage] || property.stage}
                      </span>
                    </div>
                    <div className="space-y-3 p-5">
                      <div>
                        <h3 className="line-clamp-1 font-serif text-xl font-semibold text-neutral-900">
                          {property.title}
                        </h3>
                        <p className="mt-1 flex items-center gap-1 text-sm text-neutral-500">
                          <MapPin size={14} aria-hidden="true" />
                          <span className="truncate">{property.location}</span>
                        </p>
                      </div>
                      <p className="font-medium text-neutral-900">
                        {formatPrice(property.price)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        Seller: {property.seller?.name || 'Unknown seller'}
                      </p>
                      {actions.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {actions.map((action) => (
                            <button
                              key={action}
                              type="button"
                              onClick={() =>
                                setPendingStageChange({ property, action })
                              }
                              disabled={Boolean(stageChangeLoading)}
                              className={`inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                                action === 'Move to Under Offer'
                                  ? 'bg-sky-600 text-white hover:bg-sky-700'
                                  : 'border border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                              }`}
                            >
                              {action}
                            </button>
                          ))}
                        </div>
                      )}
                      {stageActionErrors[property.id] && (
                        <p
                          role="alert"
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                        >
                          {stageActionErrors[property.id]}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
      <Footer />
      {pendingApproval && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !approvingId) {
              setPendingApproval(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="approve-listing-title"
            aria-describedby="approve-listing-description"
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-black/20 max-h-[90vh] overflow-y-auto"
          >
            <div className="relative overflow-hidden bg-neutral-950 px-6 pb-7 pt-6 text-white sm:px-8">
              <div className="absolute -right-10 -top-20 size-56 rounded-full bg-emerald-400/15 blur-3xl" />
              <div className="relative flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/65">
                <ShieldCheck size={15} aria-hidden="true" />
                Admin review
              </div>
              <h2
                id="approve-listing-title"
                className="relative mt-5 font-serif text-3xl font-semibold tracking-tight"
              >
                Approve this listing?
              </h2>
              <p
                id="approve-listing-description"
                className="relative mt-2 max-w-md text-sm leading-6 text-white/70"
              >
                Approving will make this property active and visible to buyers.
                Please confirm you have completed your review.
              </p>
            </div>

            <div className="space-y-6 px-6 py-6 sm:px-8">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                <p className="truncate font-medium text-neutral-900">
                  {pendingApproval.title}
                </p>
                <p className="mt-1 truncate text-sm text-neutral-500">
                  {pendingApproval.location}
                </p>
                <p className="mt-3 text-sm font-medium text-neutral-700">
                  {formatPrice(pendingApproval.price)}
                </p>
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPendingApproval(null)}
                  disabled={Boolean(approvingId)}
                  className="h-11 gap-2 rounded-full border-neutral-200 px-5"
                >
                  <X size={15} aria-hidden="true" />
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleApprove}
                  disabled={Boolean(approvingId)}
                  className="h-11 gap-2 rounded-full bg-sky-600 px-6 hover:bg-sky-700"
                >
                  {approvingId ? (
                    <RefreshCw
                      size={15}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Check size={16} aria-hidden="true" />
                  )}
                  {approvingId ? 'Approving...' : 'Approve & publish'}
                </Button>
              </div>
            </div>
          </section>
        </div>
      )}

      {pendingStageChange && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !stageChangeLoading) {
              setPendingStageChange(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="stage-change-title"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-black/20 max-h-[90vh] overflow-y-auto"
          >
            <div className="px-6 pt-6 sm:px-8">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
                Confirm stage change
              </p>
              <h2
                id="stage-change-title"
                className="mt-4 font-serif text-2xl font-semibold text-neutral-900"
              >
                {pendingStageChange.action}?
              </h2>
              <p className="mt-2 text-sm leading-6 text-neutral-600">
                {pendingStageChange.property.title} will move from{' '}
                {LIVE_STATUS_LABELS[pendingStageChange.property.stage] ||
                  pendingStageChange.property.stage}{' '}
                to its next stage.
              </p>
            </div>
            <div className="flex flex-col-reverse gap-3 px-6 py-6 sm:flex-row sm:justify-end sm:px-8">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPendingStageChange(null)}
                disabled={stageChangeLoading}
                className="h-11 gap-2 rounded-full border-neutral-200 px-5"
              >
                <X size={15} aria-hidden="true" />
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleStageChange}
                disabled={stageChangeLoading}
                className="h-11 gap-2 rounded-full bg-sky-600 px-6 hover:bg-sky-700"
              >
                {stageChangeLoading ? (
                  <RefreshCw
                    size={15}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check size={16} aria-hidden="true" />
                )}
                {stageChangeLoading ? 'Updating...' : 'Confirm'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
