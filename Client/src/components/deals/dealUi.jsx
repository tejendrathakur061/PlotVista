import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { getPropertyCoverPhoto } from '@/lib/propertyPhotoDisplay';
import {
  formatMoney,
  formatDate,
  relativeTime,
} from '@/components/offers/OfferDetailView';

export { formatMoney, formatDate, relativeTime };

export const DEAL_STATUS_META = {
  documents_pending: {
    label: 'Documents pending',
    pill: 'border-neutral-200 bg-neutral-100 text-neutral-700',
    dot: 'bg-neutral-400',
  },
  in_progress: {
    label: 'In progress',
    pill: 'border-blue-200 bg-blue-50 text-blue-800',
    dot: 'bg-blue-500',
  },
  completed: {
    label: 'Completed',
    pill: 'border-green-200 bg-green-50 text-green-800',
    dot: 'bg-green-600',
  },
  disputed: {
    label: 'Disputed',
    pill: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
  },
  cancelled: {
    label: 'Cancelled',
    pill: 'border-red-200 bg-red-50 text-red-700',
    dot: 'bg-red-500',
  },
};

export function DealStatusPill({ status, className = '' }) {
  const meta = DEAL_STATUS_META[status] || {
    label: status ? status.replaceAll('_', ' ') : 'Deal',
    pill: 'border-neutral-200 bg-neutral-100 text-neutral-700',
    dot: 'bg-neutral-400',
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium capitalize ${meta.pill} ${className}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function DealCard({ deal, listing, otherPartyLabel, otherPartyName }) {
  const cover = getPropertyCoverPhoto(listing);
  return (
    <Link
      to={`/deals/${deal._id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
    >
      <div className="relative">
        {cover?.url ? (
          <img src={cover.url} alt="" className="h-40 w-full object-cover" />
        ) : (
          <div className="grid h-40 w-full place-items-center bg-neutral-100 text-sm text-neutral-400">
            No photo
          </div>
        )}
        <DealStatusPill
          status={deal.status}
          className="absolute right-3 top-3 shadow-sm"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
          Deal
        </p>
        <p className="mt-1 font-serif text-2xl font-semibold text-neutral-900">
          {formatMoney(deal.dealAmount, deal.currency)}
        </p>
        <p className="mt-3 line-clamp-2 font-medium text-neutral-900">
          {deal.listingTitle || listing?.title || 'Listing'}
        </p>
        <p className="mt-1 text-xs text-neutral-500">
          {otherPartyLabel}: {otherPartyName || otherPartyLabel} ·{' '}
          <span title={new Date(deal.updatedAt).toLocaleString()}>
            Updated {relativeTime(deal.updatedAt)}
          </span>
        </p>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-neutral-900">
          Open deal
          <ArrowUpRight
            size={15}
            aria-hidden="true"
            className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </Link>
  );
}
