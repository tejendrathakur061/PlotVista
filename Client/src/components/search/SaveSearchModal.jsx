import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useToast } from '@/components/shared/useToast';
import { isBroadSavedSearch } from '@/lib/savedSearchCriteria';
import api from '@/lib/api';

/**
 * Save-search dialog. In "save" mode it creates the saved search. In "login"
 * mode it tells a guest why sign-in is needed and sends them to the login page.
 */
export default function SaveSearchModal({
  open,
  mode = 'save',
  suggestedName = '',
  criteria,
  activeFilters = [],
  onClose,
  onSaved,
  onLogin,
}) {
  const { showToast } = useToast();
  const [name, setName] = useState(suggestedName);
  const [alerts, setAlerts] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSubmitting(false);
    if (mode === 'save') {
      setName(suggestedName || 'All listings');
      setAlerts(true);
    }
  }, [open, mode, suggestedName]);

  if (!open) return null;

  const broadSearch = mode === 'save' && isBroadSavedSearch(criteria);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a name for this search.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/saved-searches', {
        name: cleanName,
        criteria,
        alertEnabled: alerts,
      });
      const savedName = data?.savedSearch?.name || cleanName;
      setSubmitting(false);
      showToast({
        type: 'success',
        title: 'Search saved',
        description: `“${savedName}” is saved.`,
        action: { label: 'View saved searches', to: '/saved-searches' },
      });
      onSaved?.(data?.savedSearch || null);
      onClose?.();
    } catch (requestError) {
      const serverMessage =
        requestError.response?.data?.message ||
        requestError.message ||
        'Unable to save this search.';
      const duplicate =
        requestError.response?.status === 400 &&
        /already have a saved search/i.test(serverMessage);
      const message = duplicate
        ? 'You already saved this search'
        : serverMessage;
      setError(message);
      setSubmitting(false);
      showToast({
        type: 'error',
        title: duplicate ? 'Search already saved' : 'Could not save search',
        description: message,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-search-title"
        className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <h2
            id="save-search-title"
            className="font-serif text-2xl font-semibold text-neutral-900"
          >
            {mode === 'login' ? 'Login to save your search' : 'Save this search'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="rounded-full p-1 text-neutral-500 hover:bg-neutral-100 disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {mode === 'login' ? (
          <>
            <p className="mt-4 text-sm leading-relaxed text-neutral-600">
              Log in or create an account to save this search and get alerts
              when new listings match it. Your current search filters stay in
              place when you come back.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Log in
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {activeFilters.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activeFilters.map((label) => (
                  <span
                    key={label}
                    className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-700"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}

            {broadSearch && (
              <p
                role="note"
                className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900"
              >
                This search has no filters. It matches every new listing, so
                alerts may be frequent.
              </p>
            )}

            <div className="space-y-2">
              <label
                htmlFor="saved-search-name"
                className="text-sm font-medium text-neutral-700"
              >
                Search name
              </label>
              <input
                id="saved-search-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                required
                disabled={submitting}
                autoFocus
                className="h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900 disabled:opacity-60"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200 px-3 py-3">
              <span className="text-sm font-medium text-neutral-700">
                Send me alerts for new matches
              </span>
              <input
                type="checkbox"
                checked={alerts}
                onChange={(event) => setAlerts(event.target.checked)}
                disabled={submitting}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900/20 ${
                  alerts ? 'bg-sky-600' : 'bg-neutral-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${
                    alerts ? 'left-4.5' : 'left-0.5'
                  }`}
                />
              </span>
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {error}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
              >
                {submitting ? 'Saving…' : 'Save search'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
