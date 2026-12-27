import { Link } from 'react-router';

/**
 * Shared empty state, matching the Compare page: a heading, a short reason
 * and one clear next step. It grows to fill the page so the footer stays at
 * the bottom of the screen.
 */
export default function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  children,
}) {
  const buttonClass =
    'mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700';

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-2 py-16 text-center">
      <h2 className="font-serif text-2xl font-semibold text-neutral-900 sm:text-3xl">
        {title}
      </h2>
      {description && (
        <p className="mt-3 max-w-md text-sm leading-6 text-neutral-500">
          {description}
        </p>
      )}
      {actionLabel && actionTo && (
        <Link to={actionTo} className={buttonClass}>
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className={buttonClass}>
          {actionLabel}
        </button>
      )}
      {children}
    </div>
  );
}
