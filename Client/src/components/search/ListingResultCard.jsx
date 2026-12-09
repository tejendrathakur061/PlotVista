import { Link } from 'react-router';
import { Bath, Bed, Building2, ImageOff, MapPin, Maximize } from 'lucide-react';
import {
  formatArea,
  formatListingPrice,
  listingModeLabel,
} from '@/lib/listingFormat';
import { prettify } from '@/lib/searchParams';

export default function ListingResultCard({ listing, onSelect, selected = false }) {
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
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-neutral-400">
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
            })}
          </p>
          <h3 className="line-clamp-1 font-medium text-neutral-900">
            {listing.title}
          </h3>
          <p className="flex items-center gap-1.5 text-sm text-neutral-500">
            <MapPin size={14} aria-hidden="true" />
            <span className="truncate">{listing.address || 'Location available on request'}</span>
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
      className={`group overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
        selected
          ? 'border-neutral-900 ring-1 ring-neutral-900'
          : 'border-neutral-200'
      }`}
    >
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
