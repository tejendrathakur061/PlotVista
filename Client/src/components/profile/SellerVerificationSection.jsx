import { useEffect, useState } from 'react';
import { Pencil, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const DOCUMENT_TYPES = [
  { value: 'license', label: 'Agent license' },
  { value: 'agency_registration', label: 'Agency registration' },
  { value: 'id_proof', label: 'ID proof' },
  { value: 'other', label: 'Other' },
];

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_DOCUMENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export default function SellerVerificationSection() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [verification, setVerification] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    license: '',
    agencyName: '',
    documentType: 'license',
  });
  const [documentFile, setDocumentFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { showToast, dismissToast } = useToast();

  useEffect(() => {
    let active = true;
    api
      .get('/users/me/seller-verification')
      .then(({ data }) => {
        if (!active) return;
        setSubmitted(Boolean(data.submitted));
        setVerification(data.verification || null);
        if (data.verification) {
          setForm({
            license: data.verification.license || '',
            agencyName: data.verification.agencyName || '',
            documentType: data.verification.documentType || 'license',
          });
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setLoadError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load seller verification.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    dismissToast();
    if (!file) {
      setDocumentFile(null);
      return;
    }
    if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
      showToast({
        type: 'error',
        title: 'Unsupported document',
        description: 'Choose a JPEG, PNG, WebP, or PDF document.',
      });
      event.target.value = '';
      setDocumentFile(null);
      return;
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      showToast({
        type: 'error',
        title: 'Document is too large',
        description: 'Choose a document that is 10 MB or smaller.',
      });
      event.target.value = '';
      setDocumentFile(null);
      return;
    }
    setDocumentFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissToast();

    if (!submitted && !documentFile) {
      showToast({
        type: 'error',
        title: 'Document required',
        description: 'Attach a verification document before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('license', form.license);
      formData.append('agencyName', form.agencyName);
      formData.append('documentType', form.documentType);
      if (documentFile) formData.append('document', documentFile);

      const { data } = editing
        ? await api.patch('/users/me/seller-verification', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          })
        : await api.post('/users/me/seller-verification', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });

      setSubmitted(true);
      setVerification(data.verification || null);
      setEditing(false);
      setDocumentFile(null);
      showToast({
        type: 'success',
        title: editing ? 'Verification updated' : 'Verification submitted',
        description: editing
          ? 'Your updated details are waiting for review.'
          : 'Our team will review your details shortly.',
      });
      window.dispatchEvent(new Event('seller-verification-updated'));
    } catch (requestError) {
      if (!submitted && requestError.response?.status === 409) {
        try {
          const { data: currentStatus } = await api.get(
            '/users/me/seller-verification',
          );
          if (currentStatus.submitted) {
            setSubmitted(true);
            setVerification(currentStatus.verification || null);
            if (currentStatus.verification) {
              setForm({
                license: currentStatus.verification.license || '',
                agencyName: currentStatus.verification.agencyName || '',
                documentType:
                  currentStatus.verification.documentType || 'license',
              });
            }
            showToast({
              type: 'success',
              title: 'Already submitted',
              description: 'Your verification is saved and awaiting review.',
            });
            window.dispatchEvent(new Event('seller-verification-updated'));
            return;
          }
        } catch (statusError) {
          showToast({
            type: 'error',
            title: 'Could not confirm submission',
            description:
              statusError.response?.data?.message ||
              statusError.message ||
              'Refresh the page to check whether your submission was saved.',
          });
          return;
        }
      }

      showToast({
        type: 'error',
        title: editing ? 'Update failed' : 'Submission failed',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to save seller verification.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section
        id="seller-verification"
        className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <span id="verification" className="block scroll-mt-24" />
        <p className="text-sm text-neutral-500">
          Loading seller verification status...
        </p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section
        id="seller-verification"
        className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <span id="verification" className="block scroll-mt-24" />
        <p className="text-sm text-destructive" role="alert">
          {loadError}
        </p>
      </section>
    );
  }

  return (
    <section
      id="seller-verification"
      className="scroll-mt-24 space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <span id="verification" className="block scroll-mt-24" />
      <div className="space-y-1">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          Seller verification
        </h2>
        <p className="text-sm text-neutral-500">
          Verify your agency to build buyer trust. You can revise your details
          any time; changes will need review again.
        </p>
      </div>

      {(submitted || verification) && !editing ? (
        verification ? (
          <>
            <dl className="grid gap-5 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="text-neutral-500">License</dt>
                <dd className="font-medium text-neutral-900">
                  {verification.license}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-neutral-500">Agency name</dt>
                <dd className="font-medium text-neutral-900">
                  {verification.agencyName}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-neutral-500">Document type</dt>
                <dd className="font-medium capitalize text-neutral-900">
                  {verification.documentType?.replace('_', ' ')}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-neutral-500">Last updated</dt>
                <dd className="font-medium text-neutral-900">
                  {verification.updatedAt || verification.uploadedAt
                    ? new Intl.DateTimeFormat(undefined, {
                        dateStyle: 'medium',
                      }).format(
                        new Date(
                          verification.updatedAt || verification.uploadedAt,
                        ),
                      )
                    : '—'}
                </dd>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <dt className="text-neutral-500">Status</dt>
                <dd>
                  <span
                    className={`inline-flex rounded-full px-3 py-0.5 text-xs font-medium ${
                      verification.isVerified
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {verification.isVerified ? 'Verified' : 'Pending review'}
                  </span>
                </dd>
              </div>
            </dl>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDocumentFile(null);
                setEditing(true);
              }}
              className="gap-2"
            >
              <Pencil size={16} aria-hidden="true" />
              Edit details
            </Button>
          </>
        ) : (
          <p className="text-sm text-neutral-600" role="status">
            Verification submitted. Our team will review it shortly.
          </p>
        )
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="seller-license">License</Label>
              <Input
                id="seller-license"
                name="license"
                maxLength={120}
                required
                value={form.license}
                onChange={updateForm}
                className="h-11 bg-white"
                placeholder="e.g. RE-LIC-12345"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="seller-agency">Agency name</Label>
              <Input
                id="seller-agency"
                name="agencyName"
                maxLength={160}
                required
                value={form.agencyName}
                onChange={updateForm}
                className="h-11 bg-white"
                placeholder="Your agency"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="seller-document-type">Document type</Label>
              <select
                id="seller-document-type"
                name="documentType"
                required
                value={form.documentType}
                onChange={updateForm}
                className="flex h-11 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
              >
                {DOCUMENT_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="seller-document">Verification document</Label>
              <label
                htmlFor="seller-document"
                className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-neutral-300 bg-neutral-50 px-4 py-3 text-sm text-neutral-700 transition-colors hover:bg-neutral-100"
              >
                <Upload size={16} aria-hidden="true" />
                {documentFile
                  ? documentFile.name
                  : submitted
                    ? 'Optional: replace the current document (max 10 MB)'
                    : 'Attach a JPEG, PNG, WebP, or PDF (max 10 MB)'}
                <input
                  id="seller-document"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="sr-only"
                  onChange={handleFileChange}
                  disabled={submitting}
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            {editing && (
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => {
                  setEditing(false);
                  setDocumentFile(null);
                  setForm({
                    license: verification?.license || '',
                    agencyName: verification?.agencyName || '',
                    documentType: verification?.documentType || 'license',
                  });
                }}
                className="mr-3 h-11 rounded-full px-6"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-full bg-neutral-900 px-6 hover:bg-neutral-800"
            >
              {submitting
                ? editing
                  ? 'Saving...'
                  : 'Submitting...'
                : editing
                  ? 'Save changes'
                  : 'Submit verification'}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
