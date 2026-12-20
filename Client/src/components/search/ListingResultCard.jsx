import { Link } from 'react-router';
import {
  ArrowUpRight,
  Bath,
  Bed,
  Building2,
  ImageOff,
  MapPin,
  Maximize,
} from 'lucide-react';
import {
  formatArea,
  formatListingPrice,
  listingModeLabel,
} from '@/lib/listingFormat';
import { prettify } from '@/lib/searchParams';
import SaveButton from '@/components/shared/SaveButton';
import { useCurrency } from '@/components/CurrencyProvider';
import CompareButton from '@/components/shared/CompareButton';
import VerifiedAgentBadge from '@/components/shared/VerifiedAgentBadge';
import VerifiedListingBadge from '@/components/shared/VerifiedListingBadge';

/**
 * Two shapes share this component:
 * - `stacked` (default, used on the home page): photo over details.
 * - `row` (used on the search page): photo on the left, details on the right.
 */
export default function ListingResultCard({
  listing,
  onSelect,
  selected = false,
  variant = 'stacked',
}) {
  if (variant === 'row') {
    return (
      <RowCard listing={listing} onSelect={onSelect} selected={selected} />
    );
  }
  return (
    <StackedCard listing={listing} onSelect={onSelect} selected={selected} />
  );
}

function StackedCard({ listing, onSelect, selected }) {
  const { currency: displayCurrency } = useCurrency();
  const locale = 'en';
  const area = formatArea(listing.area, listing.areaUnit);
  // On the search page a click moves the map; the detail link stays separate.
  const selectable = typeof onSelect === 'function';

  const body = (
    <>
      <div className="relative aspect-4/3 overflow-hidden bg-neutral-100">
        {listing.coverPhotoUrl ? (
          <img
            src={listing.coverPhotoUrl}
            alt={`${listing.title} cover photo`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-neutral-500">
            <ImageOff size={22} aria-hidden="true" />
            <span className="text-xs uppercase tracking-wider">
              Photo coming soon
            </span>
          </div>
        )}
        {listing.listingMode && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-neutral-900">
            {listingModeLabel(listing.listingMode)}
          </span>
        )}
      </div>

      <div className="space-y-2 p-5">
        <p className="font-serif text-xl font-semibold text-neutral-900">
          {formatListingPrice(listing.price, {
            mode: listing.listingMode,
            rentPeriod: listing.rentPeriod,
            fromCurrency: listing.currency || 'USD',
            toCurrency: displayCurrency,
            locale,
          })}
        </p>
        {listing.currency && listing.currency !== displayCurrency && (
          <p className="text-xs text-neutral-500">
            Original:{' '}
            {listing.currency}
          </p>
        )}
        <div className="flex items-center gap-2">
          <h3 className="line-clamp-1 font-medium text-neutral-900">
            {listing.title}
          </h3>
          <VerifiedAgentBadge verified={listing.isVerifiedAgent} compact />
          <VerifiedListingBadge verified={listing.isVerifiedListing} compact />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-neutral-500">
          <MapPin size={14} aria-hidden="true" />
          <span className="truncate">
            {listing.address || 'Location available on request'}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-neutral-200 pt-3 text-sm text-neutral-600">
          {Number.isFinite(listing.bedrooms) && (
            <span className="flex items-center gap-1.5">
              <Bed size={15} aria-hidden="true" />
              {listing.bedrooms} beds
            </span>
          )}
          {Number.isFinite(listing.bathrooms) && (
            <span className="flex items-center gap-1.5">
              <Bath size={15} aria-hidden="true" />
              {listing.bathrooms} baths
            </span>
          )}
          {area && (
            <span className="flex items-center gap-1.5">
              <Maximize size={15} aria-hidden="true" />
              {area}
            </span>
          )}
          {listing.propertyType && (
            <span className="flex items-center gap-1.5">
              <Building2 size={15} aria-hidden="true" />
              {prettify(listing.propertyType)}
            </span>
          )}
        </div>
      </div>
    </>
  );

  return (
    <li
      className={`group relative overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
        selected
          ? 'border-sky-600 ring-1 ring-sky-600'
          : 'border-neutral-200'
      }`}
    >
      <SaveButton
        listingId={listing.id}
        title={listing.title}
        className="absolute right-3 top-3 z-10"
      />
      <CompareButton
        listingId={listing.id}
        stage={listing.stage}
        className="absolute right-14 top-3 z-10"
      />
      {selectable ? (
        <>
          <button
            type="button"
            onClick={() => onSelect(listing)}
            aria-pressed={selected}
            aria-label={`Show ${listing.title} on the map`}
            className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-inset"
          >
            {body}
          </button>
          <div className="border-t border-neutral-100 px-5 py-3">
            <Link
              to={`/listings/${listing.id}`}
              className="text-sm font-medium text-neutral-900 underline underline-offset-2"
            >
              View details
            </Link>
          </div>
        </>
      ) : (
        <Link
          to={`/listings/${listing.id}`}
          className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          {body}
        </Link>
      )}
    </li>
  );
}

function RowCard({ listing, onSelect, selected }) {
  const { currency: displayCurrency } = useCurrency();
  const locale = 'en';
  const area = formatArea(listing.area, listing.areaUnit);
  // On the search page a click moves the map; the detail link stays separate.
  const selectable = typeof onSelect === 'function';

  const media = (
    <div className="pointer-events-none relative aspect-4/3 w-full shrink-0 overflow-hidden bg-neutral-100 sm:aspect-auto sm:w-52">
      {listing.coverPhotoUrl ? (
        <img
          src={listing.coverPhotoUrl}
          alt={`${listing.title} cover photo`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 bg-neutral-100 text-neutral-500">
          <ImageOff size={22} aria-hidden="true" />
          <span className="text-[11px] uppercase tracking-wider">
            Photo coming soon
          </span>
        </div>
      )}
      {listing.listingMode && (
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-neutral-900">
          {listingModeLabel(listing.listingMode)}
        </span>
      )}
      {listing.propertyType && (
        <span className="absolute bottom-3 right-3 rounded-full bg-sky-600/80 px-2.5 py-1 text-[11px] font-medium text-white">
          {prettify(listing.propertyType)}
        </span>
      )}
    </div>
  );

  const details = (
    <>
      <p className="font-serif text-xl font-semibold text-neutral-900">
        {formatListingPrice(listing.price, {
          mode: listing.listingMode,
          rentPeriod: listing.rentPeriod,
          fromCurrency: listing.currency || 'USD',
          toCurrency: displayCurrency,
          locale,
        })}
      </p>

      <div className="mt-1 flex items-center gap-2">
        <h3 className="line-clamp-1 font-medium text-neutral-900">
          {listing.title}
        </h3>
        <VerifiedAgentBadge verified={listing.isVerifiedAgent} compact />
        <VerifiedListingBadge verified={listing.isVerifiedListing} compact />
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-500">
        <MapPin size={14} className="shrink-0" aria-hidden="true" />
        <span className="truncate">
          {listing.address || 'Location available on request'}
        </span>
      </p>

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-4 text-xs text-neutral-600">
        {Number.isFinite(listing.bedrooms) && (
          <span className="flex items-center gap-1.5">
            <Bed size={14} aria-hidden="true" />
            {listing.bedrooms} beds
          </span>
        )}
        {Number.isFinite(listing.bathrooms) && (
          <span className="flex items-center gap-1.5">
            <Bath size={14} aria-hidden="true" />
            {listing.bathrooms} baths
          </span>
        )}
        {area && (
          <span className="flex items-center gap-1.5">
            <Maximize size={14} aria-hidden="true" />
            {area}
          </span>
        )}
      </div>
    </>
  );

  const saveButton = (
    <SaveButton
      listingId={listing.id}
      title={listing.title}
      className="absolute right-3 top-3 z-10"
    />
  );
  const compareButton = (
    <CompareButton
      listingId={listing.id}
      stage={listing.stage}
      className="absolute right-14 top-3 z-10"
    />
  );

  if (!selectable) {
    return (
      <li className="group relative flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-shadow hover:shadow-md sm:flex-row">
        {saveButton}
        {compareButton}
        <Link
          to={`/listings/${listing.id}`}
          className="flex flex-1 flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-inset sm:flex-row"
        >
          {media}
          <div className="flex min-w-0 flex-1 flex-col p-5">{details}</div>
        </Link>
      </li>
    );
  }

      return (
      <li className="group relative flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-shadow hover:shadow-md sm:flex-row">
      {saveButton}
      {compareButton}
      <button
        type="button"
        onClick={() => onSelect(listing)}
        aria-pressed={selected}
        aria-label={`Show ${listing.title} on the map`}
        className="absolute inset-0 z-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-inset"
      />
      {media}
      <div className="pointer-events-none flex min-w-0 flex-1 flex-col p-5">
        {details}
        <div className="mt-3 flex justify-end">
          <Link
            to={`/listings/${listing.id}`}
            className="pointer-events-auto relative z-10 inline-flex items-center gap-1 text-sm font-medium text-neutral-900 underline underline-offset-2"
          >
            View details
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </li>
  );
}
