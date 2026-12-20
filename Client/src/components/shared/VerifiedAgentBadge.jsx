import { BadgeCheck } from 'lucide-react';

/**
 * Verified agent badge. Renders nothing when `verified` is false so callers
 * can place it unconditionally. `compact` shows just the icon (for cards).
 */
export default function VerifiedAgentBadge({ verified, compact = false }) {
  if (!verified) return null;

  if (compact) {
    return (
      <span
        aria-label="Verified agent"
        title="Verified agent"
        className="inline-flex size-5 items-center justify-center rounded-full bg-sky-600 text-white"
      >
        <BadgeCheck size={12} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-700">
      <BadgeCheck size={12} aria-hidden="true" />
      Verified
    </span>
  );
}