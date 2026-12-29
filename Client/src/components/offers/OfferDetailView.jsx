import { Link } from 'react-router';
import { ArrowUpRight, Clock, MapPin, UserRound } from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';
import { getPropertyCoverPhoto } from '@/lib/propertyPhotoDisplay';
import { formatListingPrice, listingModeLabel } from '@/lib/listingFormat';

export const OFFER_STATUS_META = {
  pending: {
    label: 'Pending',
    pill: 'border-neutral-200 bg-neutral-100 text-neutral-700',
    dot: 'bg-neutral-400',
  },
  countered: {
    label: 'Countered',
    pill: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  accepted: {
    label: 'Accepted',
    pill: 'border-green-200 bg-green-50 text-green-800',
    dot: 'bg-green-600',
  },
  rejected: {
    label: 'Rejected',
    pill: 'border-red-200 bg-red-50 text-red-700',
    dot: 'bg-red-500',
  },
  expired: {
    label: 'Expired',
    pill: 'border-neutral-200 bg-neutral-50 text-neutral-500',
    dot: 'bg-neutral-400',
  },
  withdrawn: {
    label: 'Withdrawn',
    pill: 'border-neutral-200 bg-neutral-50 text-neutral-500',
    dot: 'bg-neutral-400',
  },
};

export const formatMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency || 'USD'} ${amount}`;
  }
};

export const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : '';

export const relativeTime = (value) => {
  if (!value) return '';
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return 'just now';
  if (abs < 3600) return `${Math.round(abs / 60)} min ago`;
  if (abs < 86400) return `${Math.round(abs / 3600)} h ago`;
  if (abs < 604800) return `${Math.round(abs / 86400)} d ago`;
  return formatDate(value);
};

export function OfferStatusPill({ status, className = '' }) {
  const meta = OFFER_STATUS_META[status] || {
    label: status || 'Offer',
    pill: 'border-neutral-200 bg-neutral-100 text-neutral-700',
    dot: 'bg-neutral-400',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${meta.pill} ${className}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function OfferModal({ title, onClose, children, footer }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          {title}
        </h2>
        {children}
        {footer && <div className="mt-5 flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}

export default function OfferDetailView({
  offer,
  listing,
  chain,
  isBuyer,
  backTo,
  backLabel,
  unavailableText,
  accountWarning,
  statusPanel,
}) {
  const cover = getPropertyCoverPhoto(listing);
  const currency = offer.currency || 'USD';
  const listingHref = `/listings/${listing?.id || listing?._id || offer.listingId}`;
  const otherPartyLabel = isBuyer ? 'Agent' : 'Buyer';
  const otherPartyName = isBuyer
    ? listing?.agentName || offer.agentName || 'Agent'
    : offer.buyerName || 'Buyer';
  const askingPrice =
    listing && Number.isFinite(listing.price)
      ? formatListingPrice(listing.price, {
          mode: listing.listingMode,
          rentPeriod: listing.rentPeriod,
          fromCurrency: listing.currency || 'USD',
        })
      : null;
  const items = Array.isArray(chain) ? chain : [];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
      >
        <div className="mx-auto w-full max-w-6xl">
          <BackButton to={backTo} label={backLabel} />

          <header className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                Offer
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                {listing?.title || 'Listing'}
              </h1>
              {listing?.address && (
                <p className="mt-2 flex items-start gap-1.5 text-sm text-neutral-500">
                  <MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{listing.address}</span>
                </p>
              )}
            </div>
            <OfferStatusPill status={offer.status} />
          </header>

          {accountWarning}

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              {unavailableText && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-700">
                  {unavailableText}
                </div>
              )}

              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                  Offer amount
                </p>
                <p className="mt-2 font-serif text-4xl font-semibold text-neutral-900">
                  {formatMoney(offer.offerAmount, currency)}
                </p>

                <dl className="mt-6 grid gap-5 border-t border-neutral-100 pt-6 sm:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                      <UserRound size={13} aria-hidden="true" />
                      {otherPartyLabel}
                    </dt>
                    <dd className="mt-1 truncate text-sm font-medium text-neutral-900">
                      {otherPartyName}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                      <Clock size={13} aria-hidden="true" />
                      Valid until
                    </dt>
                    <dd className="mt-1 text-sm text-neutral-900">
                      {formatDate(offer.validityUntil) || '—'}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-neutral-500">Submitted</dt>
                    <dd
                      className="mt-1 text-sm text-neutral-900"
                      title={new Date(offer.createdAt).toLocaleString()}
                    >
                      {relativeTime(offer.createdAt)}
                    </dd>
                  </div>
                </dl>

                {offer.conditions && (
                  <div className="mt-6 border-t border-neutral-100 pt-6">
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
                      Conditions
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-700">
                      {offer.conditions}
                    </p>
                  </div>
                )}
              </section>

              {statusPanel}
            </div>

            <aside className="order-first min-w-0 self-start space-y-6 lg:order-none lg:sticky lg:top-24">
              <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                {cover?.url ? (
                  <Link to={listingHref} className="block">
                    <img
                      src={cover.url}
                      alt=""
                      className="h-44 w-full object-cover"
                    />
                  </Link>
                ) : (
                  <div className="grid h-44 w-full place-items-center bg-neutral-100 text-sm text-neutral-400">
                    No photo
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                      {listing ? listingModeLabel(listing.listingMode) : 'Listing'}
                    </p>
                    {askingPrice && (
                      <p className="text-sm font-semibold text-neutral-900">
                        {askingPrice}
                      </p>
                    )}
                  </div>
                  <h2 className="mt-2 font-serif text-lg font-semibold text-neutral-900">
                    {listing?.title || 'Listing'}
                  </h2>
                  {listing?.address && (
                    <p className="mt-1 text-xs text-neutral-500">{listing.address}</p>
                  )}
                  {listing && (
                    <Link
                      to={listingHref}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 transition-colors hover:decoration-neutral-900"
                    >
                      View listing
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </section>
            </aside>
          </div>

          <section className="mt-10 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Offer history
            </h2>
            {items.length === 0 ? (
              <p className="mt-4 text-sm text-neutral-500">
                No offer history yet.
              </p>
            ) : (
              <ol className="relative mt-6 space-y-4 border-l border-neutral-200 pl-6">
                {items.map((item) => {
                  const meta = OFFER_STATUS_META[item.status] || {
                    dot: 'bg-neutral-400',
                  };
                  const isCurrent = String(item._id) === String(offer._id);
                  const isCounter = Boolean(item.parentOfferId);
                  return (
                    <li key={item._id} className="relative">
                      <span
                        className={`absolute -left-[31px] top-5 size-2.5 rounded-full ring-4 ring-white ${meta.dot}`}
                        aria-hidden="true"
                      />
                      <div
                        className={`rounded-xl border p-4 ${
                          isCurrent
                            ? 'border-neutral-300 bg-neutral-50'
                            : 'border-neutral-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                              {isCounter ? 'Counter offer' : 'Original offer'}
                            </p>
                            <p className="mt-1 font-serif text-xl font-semibold text-neutral-900">
                              {formatMoney(
                                item.offerAmount,
                                item.currency || currency,
                              )}
                            </p>
                          </div>
                          <OfferStatusPill status={item.status} />
                        </div>
                        <p className="mt-2 text-xs text-neutral-500">
                          {formatDate(item.createdAt)}
                          {item.buyerName || item.agentName
                            ? ` · ${isCounter ? item.agentName || 'Agent' : item.buyerName || 'Buyer'}`
                            : ''}
                        </p>
                        {item.conditions && (
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-600">
                            {item.conditions}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
