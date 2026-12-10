import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import authImage from '@/assets/img 4.avif';
import AuthLayout from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

const formatDate = (value) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(
    new Date(value),
  );

const NOT_RENEWABLE_MESSAGES = {
  active: 'This listing is already active.',
  sold: 'This listing has been sold.',
  rented: 'This listing has been rented.',
  draft: 'This listing is still a draft. Finish and submit it from My Listings.',
  pending_review: 'This listing is waiting for review.',
  under_offer: 'This listing is under offer.',
};

export default function RenewListing() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState(token ? 'loading' : 'error');
  const [listing, setListing] = useState(null);
  const [newExpiresAt, setNewExpiresAt] = useState(null);
  const [message, setMessage] = useState(
    token ? '' : 'This renewal link is missing its token.',
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    if (!token) return undefined;

    // Read-only preview: opening the page never performs the transition.
    api
      .get(`/properties/${id}/renew`, { params: { token } })
      .then(({ data }) => {
        if (!active) return;
        setListing(data.property);
        setNewExpiresAt(data.newExpiresAt);
        setStatus(data.renewable ? 'ready' : 'not-renewable');
      })
      .catch((requestError) => {
        if (!active) return;
        setMessage(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to check this renewal link.',
        );
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [id, token]);

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setMessage('');

    try {
      const { data } = await api.post(
        `/properties/${id}/renew?token=${encodeURIComponent(token)}`,
      );
      setListing(data.property);
      setNewExpiresAt(data.expires_at);
      setStatus('renewed');
    } catch (requestError) {
      setMessage(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to renew this listing.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout image={authImage}>
      <div className="space-y-6">
        {status === 'loading' && (
          <p className="text-sm text-neutral-500" role="status">
            Checking this renewal link...
          </p>
        )}

        {status === 'error' && (
          <>
            <div className="space-y-2">
              <h1 className="font-serif text-3xl font-semibold text-neutral-900">
                This renewal link isn&apos;t valid
              </h1>
              <p className="text-sm text-neutral-500">{message}</p>
            </div>
            <p className="text-sm text-neutral-500">
              <Link
                to="/my-listings"
                className="font-medium text-neutral-900 hover:underline"
              >
                Back to my listings
              </Link>
            </p>
          </>
        )}

        {status === 'not-renewable' && (
          <>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
                Renewal
              </p>
              <h1 className="font-serif text-3xl font-semibold text-neutral-900">
                This listing is not renewable
              </h1>
              <p className="text-sm text-neutral-600">
                Current stage:{' '}
                <span className="font-medium capitalize text-neutral-900">
                  {(listing?.stage || 'unknown').replaceAll('_', ' ')}
                </span>{' '}
                <span className="text-neutral-400">({listing?.stage})</span>
              </p>
              <p className="text-sm text-neutral-500">
                {listing?.title ? `${listing.title} — ` : ''}
                {NOT_RENEWABLE_MESSAGES[listing?.stage] ||
                  'It is not in a stage that can be renewed.'}
              </p>
            </div>
            <Link
              to="/my-listings"
              className="inline-flex h-11 items-center justify-center rounded-full border border-neutral-300 px-6 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
            >
              Back to my listings
            </Link>
          </>
        )}

        {status === 'ready' && listing && (
          <>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
                Renewal
              </p>
              <h1 className="font-serif text-3xl font-semibold text-neutral-900">
                Renew this listing?
              </h1>
              <p className="text-sm text-neutral-500">
                {listing.stage === 'active'
                  ? `${listing.title} is still active. Renewing now gives it a fresh expiry date.`
                  : `${listing.title} is ${listing.stage === 'expired' ? 'expired' : 'withdrawn'}. Renewing makes it active for buyers again with a fresh expiry date.`}
              </p>
            </div>

            <dl className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">Listing</dt>
                <dd className="text-right font-medium text-neutral-900">
                  {listing.title}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">Current stage</dt>
                <dd className="text-right capitalize text-neutral-900">
                  {listing.stage.replaceAll('_', ' ')}
                </dd>
              </div>
              {listing.expires_at && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-500">
                    {listing.stage === 'active' ? 'Current expiry' : 'Previous expiry'}
                  </dt>
                  <dd className="text-right text-neutral-900">
                    {formatDate(listing.expires_at)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4">
                <dt className="text-neutral-500">New expiry</dt>
                <dd className="text-right font-medium text-neutral-900">
                  {newExpiresAt ? formatDate(newExpiresAt) : '—'}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-neutral-500">
              Nothing changes until you confirm.
            </p>

            {message && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {message}
              </p>
            )}

            <div className="flex flex-col gap-3">
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className="h-11 w-full rounded-full bg-neutral-900 hover:bg-neutral-800"
              >
                {submitting ? 'Renewing...' : 'Confirm Renew'}
              </Button>
              <Link
                to="/my-listings"
                className="text-center text-sm font-medium text-neutral-700 hover:text-neutral-900"
              >
                Back to my listings
              </Link>
            </div>
          </>
        )}

        {status === 'renewed' && (
          <>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
                Renewed
              </p>
              <h1 className="font-serif text-3xl font-semibold text-neutral-900">
                Renewed.
              </h1>
              <p className="text-sm text-neutral-500">
                {listing?.title
                  ? `${listing.title} is active again.`
                  : 'Your listing is active again.'}
                {newExpiresAt
                  ? ` New expiry: ${formatDate(newExpiresAt)}.`
                  : ''}
              </p>
            </div>
            <Link
              to="/my-listings"
              className="inline-flex h-11 items-center justify-center rounded-full bg-neutral-900 px-6 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
            >
              Go to my listings
            </Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
