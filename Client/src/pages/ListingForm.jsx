import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Save,
  Upload,
  X,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const PROPERTY_TYPES = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'villa', label: 'Villa' },
  { value: 'house', label: 'House' },
  { value: 'penthouse', label: 'Penthouse' },
  { value: 'plot', label: 'Plot' },
  { value: 'commercial', label: 'Commercial' },
];

const LISTING_TYPES = [
  { value: 'sale', label: 'For sale' },
  { value: 'rent', label: 'For rent' },
];

const STAGE_META = {
  draft: {
    label: 'Draft',
    pill: 'bg-neutral-100 text-neutral-700',
    banner: 'border-neutral-200 bg-neutral-50 text-neutral-700',
    description: 'Only you can see this listing.',
  },
  pending_review: {
    label: 'Pending',
    pill: 'bg-amber-50 text-amber-700',
    banner: 'border-amber-200 bg-amber-50 text-amber-800',
    description: 'Awaiting review before going live.',
  },
  active: {
    label: 'Active',
    pill: 'bg-emerald-50 text-emerald-700',
    banner: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    description: 'Visible to buyers and advisors.',
  },
};

const MAX_IMAGES = 6;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const emptyForm = {
  title: '',
  description: '',
  propertyType: 'apartment',
  listingType: 'sale',
  agentName: '',
  price: '',
  location: '',
  stage: 'pending_review',
};

const fromProperty = (p) => ({
  title: p.title || '',
  description: p.description || '',
  propertyType: p.propertyType || 'apartment',
  listingType: p.listingType || 'sale',
  agentName: p.agentName || '',
  price: p.price != null ? String(p.price) : '',
  location: p.location || '',
  stage: p.stage || 'draft',
});

const formatPrice = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(num);
};

export default function ListingForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useOutletContext();
  const { showToast, dismissToast } = useToast();

  const [step, setStep] = useState('form');
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [originalForm, setOriginalForm] = useState(null);
  const [images, setImages] = useState([]);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [removedPublicIds, setRemovedPublicIds] = useState([]);
  const [showSuccessModal, setShowSuccessModal] = useState(
    Boolean(location.state?.showSuccess),
  );
  const [successKind, setSuccessKind] = useState(
    location.state?.successKind || '',
  );
  const [savingAction, setSavingAction] = useState('');
  const [savedId, setSavedId] = useState(id || '');

  const pendingFilesRef = useRef(pendingFiles);
  useEffect(() => {
    pendingFilesRef.current = pendingFiles;
  }, [pendingFiles]);

  useEffect(() => {
    if (location.state?.showSuccess) {
      window.history.replaceState(null, '', location.pathname);
    }
  }, [location.state, location.pathname]);

  useEffect(
    () => () => {
      pendingFilesRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    },
    [],
  );

  useEffect(() => {
    if (user && user.role !== 'seller') {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!isEdit) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    api
      .get(`/properties/${id}`)
      .then(({ data }) => {
        if (!active) return;
        const loaded = fromProperty(data.property);
        setForm(loaded);
        setOriginalForm(loaded);
        setImages(data.property.images || []);
      })
      .catch((requestError) => {
        if (!active) return;
        setLoadError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load this listing.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const isDirty = useMemo(() => {
    if (!isEdit) return true;
    if (!originalForm) return false;
    const fieldDirty = Object.keys(form).some(
      (key) => form[key] !== originalForm[key],
    );
    return fieldDirty || pendingFiles.length > 0 || removedPublicIds.length > 0;
  }, [form, originalForm, pendingFiles, removedPublicIds, isEdit]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleAddImages = (event) => {
    const input = event.currentTarget;
    const selected = Array.from(input.files || []);
    input.value = '';
    if (selected.length === 0) return;
    dismissToast();

    const usedSlots = images.length + pendingFiles.length;
    const remainingSlots = MAX_IMAGES - usedSlots;
    if (remainingSlots <= 0) {
      showToast({
        type: 'error',
        title: 'No slots available',
        description: `Maximum ${MAX_IMAGES} images per listing.`,
      });
      return;
    }

    const seenKeys = new Set(
      pendingFiles.map((p) => `${p.file.name}-${p.file.size}`),
    );
    const accepted = [];
    for (const file of selected) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        showToast({
          type: 'error',
          title: 'Unsupported image',
          description: 'Only JPEG, PNG, WebP, or AVIF.',
        });
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        showToast({
          type: 'error',
          title: 'Image too large',
          description: 'Max 5 MB each.',
        });
        continue;
      }
      const key = `${file.name}-${file.size}`;
      if (seenKeys.has(key)) continue;
      if (accepted.length >= remainingSlots) {
        showToast({
          type: 'error',
          title: 'Too many images',
          description: `You can add ${remainingSlots} more.`,
        });
        break;
      }
      seenKeys.add(key);
      accepted.push(file);
    }
    if (accepted.length === 0) return;
    setPendingFiles((current) => [
      ...current,
      ...accepted.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  };

  const handleRemovePending = (index) => {
    setPendingFiles((current) => {
      const next = [...current];
      URL.revokeObjectURL(next[index].previewUrl);
      next.splice(index, 1);
      return next;
    });
  };

  const handleRemoveExisting = (publicId) => {
    setImages((current) => current.filter((img) => img.publicId !== publicId));
    setRemovedPublicIds((current) => [...current, publicId]);
  };

  const handleReview = (event) => {
    event.preventDefault();
    const priceNum = Number(form.price);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      showToast({
        type: 'error',
        title: 'Invalid price',
        description: 'Enter a valid non-negative price.',
      });
      return;
    }
    dismissToast();
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToEdit = () => {
    setStep('form');
    setSaveError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmSave = async (action = 'submit') => {
    setStep('saving');
    setSaveError('');
    setSavingAction(action);
    dismissToast();

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      propertyType: form.propertyType,
      listingType: form.listingType,
      agentName: form.agentName.trim(),
      price: Number(form.price),
      location: form.location.trim(),
    };

    let currentId = id || savedId;
    const successKind =
      action === 'draft'
        ? 'draft'
        : !currentId || form.stage === 'draft'
          ? 'submitted'
          : 'updated';
    let imageUploadError = '';

    try {
      if (!currentId) {
        const { data } =
          action === 'draft'
            ? await api.post('/properties/drafts', payload)
            : await api.post('/properties', payload);
        currentId = data.property.id;
        setSavedId(currentId);
      } else if (action === 'draft') {
        await api.patch(`/properties/${currentId}/draft`, payload);
      } else if (form.stage === 'draft') {
        await api.post(`/properties/${currentId}/submit`, payload);
      } else {
        await api.patch(`/properties/${currentId}`, payload);
      }

      if (pendingFiles.length > 0) {
        const formData = new FormData();
        for (const { file } of pendingFiles) formData.append('images', file);
        try {
          await api.post(`/properties/${currentId}/images`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } catch (error) {
          imageUploadError =
            error.response?.data?.message ||
            error.message ||
            'Unable to upload listing photos.';
        }
      }

      for (const publicId of removedPublicIds) {
        try {
          await api.delete(
            `/properties/${currentId}/images?publicId=${encodeURIComponent(publicId)}`,
          );
        } catch {
          // best-effort; continue
        }
      }

      setSavedId(currentId);
      setSuccessKind(successKind);
      setShowSuccessModal(true);

      if (isEdit) {
        const { data } = await api.get(`/properties/${currentId}`);
        const loaded = fromProperty(data.property);
        setForm(loaded);
        setOriginalForm(loaded);
        setImages(data.property.images || []);
        setPendingFiles([]);
        setRemovedPublicIds([]);
        setStep('form');
      } else {
        setPendingFiles([]);
        setRemovedPublicIds([]);
        navigate(`/listings/${currentId}/edit`, {
          replace: true,
          state: {
            showSuccess: true,
            successKind,
          },
        });
      }
      if (imageUploadError) {
        showToast({
          type: 'error',
          title: 'Listing saved, but photos failed',
          description: imageUploadError,
        });
      }
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to save listing.',
      );
      setStep('review');
    } finally {
      setSavingAction('');
    }
  };

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
    if (step === 'saving') setStep('form');
  };

  const handleCancel = () => {
    if (isDirty && !window.confirm('Discard unsaved changes?')) return;
    navigate('/profile');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
          <p className="flex items-center gap-2 text-sm text-neutral-500">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Loading listing...
          </p>
        </main>
        <Footer />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-5xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
            <p className="text-sm text-destructive" role="alert">
              {loadError}
            </p>
            <Link
              to="/profile"
              className="mt-6 inline-flex h-10 items-center rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
            >
              Back to profile
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const totalImages = images.length + pendingFiles.length;
  const remainingSlots = MAX_IMAGES - totalImages;
  const stageMeta = STAGE_META[form.stage];
  const saving = step === 'saving';

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
        <Link
          to="/profile"
          className="mb-5 inline-flex items-center gap-1.5 text-sm text-neutral-500 transition-colors border border-neutral-300 hover:text-neutral-900 bg-black/0 hover:bg-black/5 rounded-full px-4 py-2"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to profile
        </Link>

        <header className="mb-6 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              {step === 'review' || step === 'saving'
                ? 'Review before saving'
                : isEdit
                  ? 'Editing listing'
                  : 'New listing'}
            </span>
            {isEdit && (
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${stageMeta.pill}`}
              >
                {stageMeta.label}
              </span>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
            {step === 'review' || step === 'saving'
              ? 'Confirm your listing'
              : isEdit
                ? form.title.trim() || 'Untitled listing'
                : 'Create a new listing'}
          </h1>
          <p className="text-sm text-neutral-500">
            {step === 'review' || step === 'saving'
              ? 'Check the details below. Go back if you need to make changes, or save when ready.'
              : isEdit
                ? `Listing #${id.slice(-6)} — update the details and review before saving.`
                : 'Fill in the details. You will get a chance to review everything before it saves.'}
          </p>
        </header>

        {isEdit && step === 'form' && (
          <div
            className={`mb-6 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${stageMeta.banner}`}
          >
            <AlertCircle
              size={16}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <p>{stageMeta.description}</p>
          </div>
        )}

        {saveError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {saveError}
          </div>
        )}

        {step === 'form' && (
          <form onSubmit={handleReview} className="space-y-8">
            <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-6 font-serif text-2xl font-semibold text-neutral-900">
                Property details
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="listing-title">Title</Label>
                  <Input
                    id="listing-title"
                    name="title"
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={updateField}
                    className="h-11 bg-white"
                    placeholder="Sea-facing penthouse in Bandra"
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="listing-description">Description</Label>
                  <textarea
                    id="listing-description"
                    name="description"
                    required
                    maxLength={5000}
                    rows={4}
                    value={form.description}
                    onChange={updateField}
                    className="flex w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm shadow-xs placeholder:text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                    placeholder="A quiet 4BHK penthouse with a private terrace and panoramic sea views."
                  />
                  <p className="text-xs text-neutral-500">
                    {form.description.length} / 5000
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="listing-property-type">Property type</Label>
                  <select
                    id="listing-property-type"
                    name="propertyType"
                    required
                    value={form.propertyType}
                    onChange={updateField}
                    className="flex h-11 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                  >
                    {PROPERTY_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="listing-listing-type">Listing type</Label>
                  <select
                    id="listing-listing-type"
                    name="listingType"
                    required
                    value={form.listingType}
                    onChange={updateField}
                    className="flex h-11 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
                  >
                    {LISTING_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="listing-agent">Agent name</Label>
                  <Input
                    id="listing-agent"
                    name="agentName"
                    required
                    maxLength={120}
                    value={form.agentName}
                    onChange={updateField}
                    className="h-11 bg-white"
                    placeholder="John Doe"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="listing-price">Price</Label>
                  <Input
                    id="listing-price"
                    name="price"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.price}
                    onChange={updateField}
                    className="h-11 bg-white"
                    placeholder="12500000"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="listing-location">Location</Label>
                  <Input
                    id="listing-location"
                    name="location"
                    required
                    maxLength={200}
                    value={form.location}
                    onChange={updateField}
                    className="h-11 bg-white"
                    placeholder="Bandra West, Mumbai"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                    Photos
                  </h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    Up to {MAX_IMAGES} images — {remainingSlots} slot
                    {remainingSlots === 1 ? '' : 's'} left.
                  </p>
                </div>
                {remainingSlots > 0 && (
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50">
                    <Upload size={16} aria-hidden="true" />
                    Add images
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      multiple
                      className="sr-only"
                      onChange={handleAddImages}
                    />
                  </label>
                )}
              </div>

              {totalImages === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-6 py-10 text-center">
                  <Plus
                    size={24}
                    className="mx-auto text-neutral-500"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm text-neutral-500">
                    No photos yet. Add up to {MAX_IMAGES} images.
                  </p>
                </div>
              ) : (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {images.map((img) => (
                    <div
                      key={img.publicId}
                      className="group relative size-32 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 sm:size-40"
                    >
                      <img
                        src={img.url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveExisting(img.publicId)}
                        aria-label="Remove image"
                        className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  {pendingFiles.map((pending, index) => (
                    <div
                      key={`pending-${index}`}
                      className="group relative size-32 shrink-0 overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-neutral-50 sm:size-40"
                    >
                      <img
                        src={pending.previewUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                        New
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePending(index)}
                        aria-label="Remove image"
                        className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900"
              >
                Cancel
              </button>
              <Button
                type="submit"
                className="h-11 rounded-full bg-sky-600 px-6 hover:bg-sky-700"
              >
                {isEdit ? 'Review changes' : 'Review listing'}
              </Button>
            </div>
          </form>
        )}

        {(step === 'review' || step === 'saving') && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Listing summary
                </h2>
                {isEdit && (
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${stageMeta.pill}`}
                  >
                    {stageMeta.label}
                  </span>
                )}
              </div>
              <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-neutral-500">Title</dt>
                  <dd className="mt-1 font-medium text-neutral-900">
                    {form.title || '—'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-neutral-500">Description</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-neutral-900">
                    {form.description || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Property type</dt>
                  <dd className="mt-1 capitalize text-neutral-900">
                    {form.propertyType}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Listing type</dt>
                  <dd className="mt-1 capitalize text-neutral-900">
                    {form.listingType}
                  </dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Agent name</dt>
                  <dd className="mt-1 text-neutral-900">{form.agentName}</dd>
                </div>
                <div>
                  <dt className="text-neutral-500">Price</dt>
                  <dd className="mt-1 text-neutral-900">
                    {formatPrice(form.price)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-neutral-500">Location</dt>
                  <dd className="mt-1 text-neutral-900">{form.location}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="mb-4 font-serif text-2xl font-semibold text-neutral-900">
                Photos{' '}
                <span className="text-base font-normal text-neutral-500">
                  ({totalImages})
                </span>
              </h2>
              {totalImages === 0 ? (
                <p className="text-sm text-neutral-500">
                  No photos will be saved with this listing.
                </p>
              ) : (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {images.map((img) => (
                    <div
                      key={img.publicId}
                      className="size-28 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 sm:size-32"
                    >
                      <img
                        src={img.url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))}
                  {pendingFiles.map((pending, index) => (
                    <div
                      key={`review-${index}`}
                      className="relative size-28 shrink-0 overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-neutral-50 sm:size-32"
                    >
                      <img
                        src={pending.previewUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                        New
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={handleBackToEdit}
                disabled={saving}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-neutral-300 px-6 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-60"
              >
                <Pencil size={16} aria-hidden="true" />
                Back to edit
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleConfirmSave('draft')}
                disabled={saving}
                className="h-11 gap-2 rounded-full px-6"
              >
                {saving && savingAction === 'draft' ? (
                  <>
                    <Loader2
                      size={16}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    Saving draft...
                  </>
                ) : (
                  <>
                    <Save size={16} aria-hidden="true" />
                    Save as Draft
                  </>
                )}
              </Button>
              <Button
                type="button"
                onClick={() => handleConfirmSave('submit')}
                disabled={saving}
                className="h-11 gap-2 rounded-full bg-sky-600 px-6 hover:bg-sky-700"
              >
                {saving && savingAction === 'submit' ? (
                  <>
                    <Loader2
                      size={16}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check size={16} aria-hidden="true" />
                    {!isEdit
                      ? 'Confirm & create listing'
                      : form.stage === 'draft'
                        ? 'Submit for review'
                        : 'Confirm & save changes'}
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </main>
      <Footer />

      {showSuccessModal && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex flex-col items-center text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={32} aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-serif text-2xl font-semibold text-neutral-900">
                {successKind === 'draft'
                  ? 'Draft saved'
                  : successKind === 'submitted'
                    ? 'Listing submitted'
                    : 'Changes saved'}
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
                {successKind === 'draft'
                  ? 'Your listing is saved privately as a draft.'
                  : successKind === 'submitted'
                    ? 'Your listing has been submitted and is waiting for review.'
                    : 'Your listing has been updated.'}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                onClick={handleCloseSuccessModal}
                className="h-11 rounded-full bg-sky-600 hover:bg-sky-700"
              >
                Done
              </Button>
              <Link
                to="/my-listings"
                onClick={handleCloseSuccessModal}
                className="inline-flex h-11 items-center justify-center rounded-full border border-neutral-300 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                Go to my listings
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
