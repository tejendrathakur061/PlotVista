import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, ArrowLeft, CheckCircle2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PROPERTY_TYPE_CONFIG } from '@/config/propertyTypes';
import { getMissingListingFields } from './reviewValidation';

const hasValue = (value) =>
  value !== null && value !== undefined && String(value).trim() !== '';

const formatLabel = (value) =>
  String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatValue = (value) => {
  if (value === null || value === undefined || value === '') return 'Not provided';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    return value.length ? value.map(formatLabel).join(', ') : 'None selected';
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

function SummarySection({ title, children }) {
  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="border-b border-neutral-100 pb-3 font-serif text-lg font-semibold text-neutral-900">
        {title}
      </h3>
      {children}
    </section>
  );
}

function SummaryRows({ rows }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {rows.map(([label, value]) => {
        const empty =
          value === null ||
          value === undefined ||
          String(value).trim() === '' ||
          (Array.isArray(value) && value.length === 0);
        return (
          <div key={label} className="min-w-0 space-y-1">
            <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-500">
              {label}
            </dt>
            <dd
              className={`wrap-break-word text-sm ${
                empty ? 'text-neutral-400' : 'text-neutral-900'
              }`}
            >
              {formatValue(value)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function Step7Review({
  formState,
  agentVerification,
  verificationLoading,
  verificationError,
  onBack,
  onSubmit,
  onViewListings,
  submitting,
  submitError,
  readOnly,
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const { blocking, warnings } = getMissingListingFields(formState);
  const completeness = Math.max(0, Math.min(100, Number(formState.completenessScore) || 0));
  const completenessMissing = Array.isArray(formState.completenessMissing)
    ? formState.completenessMissing
    : [];
  const completenessMet = completeness >= 80;
  const propertyFields =
    PROPERTY_TYPE_CONFIG[formState.propertyType]?.fields || [];
  const typeSpecificRows = Object.entries(formState.typeSpecific || {}).map(
    ([key, value]) => [
      propertyFields.find((field) => field.key === key)?.label ||
        formatLabel(key),
      value,
    ],
  );
  const isApproved = agentVerification?.status === 'approved';
  const isSubmitted = formState.stage === 'pending_review';

  let verificationMessage = '';
  if (agentVerification?.status === 'pending') {
    verificationMessage =
      'Your seller verification is pending admin review. You cannot submit listings yet.';
  } else if (agentVerification?.status === 'rejected') {
    verificationMessage = agentVerification.rejectionReason
      ? `Your seller verification was rejected: ${agentVerification.rejectionReason}`
      : 'Your seller verification was rejected. Please update your verification details.';
  } else if (!isApproved && !verificationLoading && !verificationError) {
    verificationMessage =
      'Complete seller verification before submitting this listing.';
  }

  const submitDisabled =
    submitting ||
    readOnly ||
    isSubmitted ||
    verificationLoading ||
    Boolean(verificationError) ||
    !isApproved ||
    blocking.length > 0 ||
    !completenessMet ||
    Boolean(formState.profanityFlagged);

  const viewListings = useCallback(() => {
    setSuccessOpen(false);
    onViewListings();
  }, [onViewListings]);

  const confirmSubmission = async () => {
    const submitted = await onSubmit();
    setConfirmOpen(false);
    if (submitted) setSuccessOpen(true);
  };

  useEffect(() => {
    if (!confirmOpen && !successOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || submitting) return;
      setConfirmOpen(false);
      if (successOpen) viewListings();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmOpen, successOpen, submitting, viewListings]);

  return (
    <div className="space-y-7">
      <header className="space-y-1.5">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          Review your listing
        </h2>
        <p className="text-sm text-neutral-600">
          Check the details below before submitting your listing for review.
        </p>
      </header>

      {isSubmitted && (
        <p
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          role="status"
        >
          <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          Pending Review — your listing has been submitted.
        </p>
      )}

      {isApproved && !isSubmitted && (
        <p
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Seller verification is approved. Optional listing warnings below do
            not prevent submission.
          </span>
        </p>
      )}

      <div className="space-y-4 rounded-2xl bg-neutral-50/60 p-1 sm:p-2">
        <SummarySection title="Basics">
          <SummaryRows
            rows={[
              ['Title', formState.title],
              ['Description', formState.description],
              ['Property type', formatLabel(formState.propertyType || '')],
              ['Listing mode', formatLabel(formState.listingMode || '')],
            ]}
          />
        </SummarySection>

        <SummarySection title="Property details">
          {typeSpecificRows.length ? (
            <SummaryRows rows={typeSpecificRows} />
          ) : (
            <p className="text-sm text-neutral-600">
              No type-specific details added.
            </p>
          )}
        </SummarySection>

        <SummarySection title="Pricing">
          <SummaryRows
            rows={
              formState.listingMode === 'rent'
                ? [
                    ['Rent amount', formState.rentAmount],
                    ['Rent period', formState.rentPeriod],
                    ['Deposit', formState.deposit],
                    ['Maintenance', formState.maintenance],
                  ]
                : [['Sale price', formState.salePrice]]
            }
          />
        </SummarySection>

        <SummarySection title="Attributes & amenities">
          <SummaryRows
            rows={[
              ['Bedrooms', formState.bedrooms],
              ['Bathrooms', formState.bathrooms],
              ['Area', hasValue(formState.area)
                ? `${formatValue(formState.area)} ${formState.areaUnit || 'sqft'}`
                : null],
              ['Furnishing', formatLabel(formState.furnishing || '')],
              ['Amenities', formState.amenities],
            ]}
          />
        </SummarySection>

        <SummarySection title="Photos">
          {formState.photos?.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {formState.photos.map((photo, index) => (
                <li
                  key={photo.id || photo._id || photo.publicId || index}
                  className="overflow-hidden rounded-xl border border-neutral-200 bg-white"
                >
                  <img
                    src={photo.thumbnailUrl || photo.url}
                    alt={photo.caption || `Listing photo ${index + 1}`}
                    className="h-28 w-full object-cover"
                  />
                  <p
                    className={`px-3 py-2 text-xs ${
                      photo.isCover
                        ? 'font-medium text-sky-700'
                        : 'text-neutral-700'
                    }`}
                  >
                    {photo.isCover ? 'Cover photo' : photo.caption || 'Photo'}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-600">No photos added.</p>
          )}
        </SummarySection>

        <SummarySection title="Location">
          <SummaryRows
            rows={[
              ['Address', formState.address],
              ['Latitude', formState.latitude],
              ['Longitude', formState.longitude],
              ['Neighborhood notes', formState.neighborhoodNotes],
            ]}
          />
        </SummarySection>
      </div>

      <section
        className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6"
        aria-labelledby="completeness-heading"
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="completeness-heading"
            className="font-serif text-lg font-semibold text-neutral-900"
          >
            Listing completeness
          </h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              completenessMet
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {completeness}%
          </span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-neutral-100"
          role="progressbar"
          aria-valuenow={completeness}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Listing completeness"
        >
          <div
            className={`h-full rounded-full ${
              completenessMet ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
            style={{ width: `${completeness}%` }}
          />
        </div>
        {completenessMissing.length > 0 ? (
          <div>
            <p className="text-sm text-neutral-600">
              {completenessMet
                ? 'Suggested additions:'
                : 'Reach 80% to submit. Still missing:'}
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {completenessMissing.map((item) => (
                <li
                  key={item}
                  className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-700"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-neutral-600">
            All listing details are present.
          </p>
        )}
      </section>

      {formState.profanityFlagged && (
        <div
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          <AlertTriangle size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">This listing contains flagged content.</p>
            <p className="mt-1">
              Remove these words to submit: {formState.profanityReason || 'see the title, description or notes'}.
            </p>
          </div>
        </div>
      )}

      {blocking.length > 0 && (
        <div
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          <AlertTriangle size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Complete these required fields to submit:</p>
            <ul className="mt-2 list-inside list-disc">
              {blocking.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Optional listing details to consider adding:</p>
            <ul className="mt-2 list-inside list-disc">
              {warnings.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
            <p className="mt-2">These do not prevent submission.</p>
          </div>
        </div>
      )}

      {verificationLoading && (
        <p className="text-sm text-neutral-600" role="status">
          Checking seller verification status…
        </p>
      )}

      {verificationError && (
        <div className="space-y-2 text-sm text-red-700" role="alert">
          <p>{verificationError}</p>
          <Link
            to="/profile#verification"
            className="inline-flex font-medium text-sky-700 underline underline-offset-4 hover:text-sky-800"
          >
            Go to seller verification
          </Link>
        </div>
      )}

      {verificationMessage && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{verificationMessage}</p>
          <Link
            to="/profile#verification"
            className="mt-2 inline-flex items-center rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200 transition-colors hover:bg-amber-100"
          >
            Go to seller verification
          </Link>
        </div>
      )}

      {submitError && (
        <p className="text-sm text-red-700" role="alert">
          {submitError}
        </p>
      )}

      {!readOnly && !isSubmitted && (
        <div className="flex justify-between border-t border-neutral-100 pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={submitting}
            className="h-11 rounded-full border-neutral-300 px-5 text-neutral-700"
          >
            <ArrowLeft aria-hidden="true" />
            Back
          </Button>
          <Button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={submitDisabled}
            className="h-11 rounded-full bg-sky-600 px-6 text-sm font-medium text-white hover:bg-sky-700"
          >
            {submitting ? 'Submitting…' : 'Submit for review'}
            {!submitting && <Send size={15} aria-hidden="true" />}
          </Button>
        </div>
      )}

      {confirmOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setConfirmOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-confirm-title"
            aria-describedby="submit-confirm-description"
            className="w-full max-w-md space-y-5 rounded-3xl bg-white p-5 shadow-2xl sm:p-7 max-h-[90vh] overflow-y-auto"
          >
            <div className="space-y-2">
              <span className="grid size-11 place-items-center rounded-full bg-sky-50 text-sky-600">
                <Send size={18} aria-hidden="true" />
              </span>
              <h2
                id="submit-confirm-title"
                className="font-serif text-2xl font-semibold text-neutral-900"
              >
                Submit this listing?
              </h2>
              <p
                id="submit-confirm-description"
                className="text-sm leading-6 text-neutral-600"
              >
                You can’t edit the listing while it is under review. Submit it
                now for admin review?
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="h-10 rounded-full border-neutral-300 px-5 text-neutral-700"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={confirmSubmission}
                disabled={submitting}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
              >
                {submitting ? 'Submitting…' : 'Confirm submit'}
              </Button>
            </div>
          </section>
        </div>
      )}

      {successOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) viewListings();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-success-title"
            aria-describedby="submit-success-description"
            className="w-full max-w-md space-y-5 rounded-3xl bg-white p-5 shadow-2xl sm:p-7 max-h-[90vh] overflow-y-auto"
          >
            <div className="space-y-2">
              <span className="grid size-11 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={20} aria-hidden="true" />
              </span>
              <h2
                id="submit-success-title"
                className="font-serif text-2xl font-semibold text-neutral-900"
              >
                Listing submitted
              </h2>
              <p
                id="submit-success-description"
                className="text-sm leading-6 text-neutral-600"
                role="status"
              >
                Your property is now Pending Review. We’ll notify you when the
                review is complete.
              </p>
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={viewListings}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
              >
                View my listings
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
