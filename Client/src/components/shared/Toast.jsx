import { useEffect } from 'react';
import { Link } from 'react-router';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;

    const timeout = window.setTimeout(
      onClose,
      toast.type === 'success' ? 4500 : 6500,
    );
    return () => window.clearTimeout(timeout);
  }, [toast, onClose]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  const Icon = isSuccess ? CheckCircle2 : AlertCircle;

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-70 w-[calc(100%-2rem)] max-w-sm sm:right-6 sm:top-6">
      <div
        role={isSuccess ? 'status' : 'alert'}
        aria-live={isSuccess ? 'polite' : 'assertive'}
        className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl shadow-neutral-900/10"
      >
        <span
          className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${
            isSuccess
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutral-900">{toast.title}</p>
          <p className="mt-1 text-sm leading-5 text-neutral-600">
            {toast.description}
          </p>
          {toast.action?.to && (
            <Link
              to={toast.action.to}
              onClick={onClose}
              className="mt-2 inline-block text-sm font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600"
            >
              {toast.action.label || 'View'}
            </Link>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="rounded-full p-1 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
