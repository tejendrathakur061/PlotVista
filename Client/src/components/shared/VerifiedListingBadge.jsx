import { BadgeCheck } from 'lucide-react';

const VERIFIED_LISTING_TITLE =
  'Verified listing: verified agent, complete details, passed content check, and at least one photo.';

/**
 * Verified listing badge. Renders nothing when `verified` is false.
 * `compact` shows just the icon (for cards).
 */
export default function VerifiedListingBadge({ verified, compact = false }) {
  if (!verified) return null;

  if (compact) {
    return (
      <span
        aria-label="Verified listing"
        title={VERIFIED_LISTING_TITLE}
        className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-700 text-white"
      >
        <BadgeCheck size={12} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      title={VERIFIED_LISTING_TITLE}
      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-emerald-800"
    >
      <BadgeCheck size={12} aria-hidden="true" />
      Verified listing
    </span>
  );
}