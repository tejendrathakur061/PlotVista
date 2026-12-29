import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { PROPERTY_TYPE_CONFIG } from '@/config/propertyTypes';
import Step1Basics from './steps/Step1Basics';
import Step2TypeSpecific from './steps/Step2TypeSpecific';
import Step3Pricing from './steps/Step3Pricing';
import Step4Attributes from './steps/Step4Attributes';
import Step5Media from './steps/Step5Media';
import Step6Location from './steps/Step6Location';
import Step7Review from './steps/Step7Review';
import { getMissingListingFields } from './steps/reviewValidation';
import WizardProgress from './components/WizardProgress';

const CLEARED_PRICING_FIELDS = {
  salePrice: null,
  rentAmount: null,
  rentPeriod: null,
  deposit: null,
  maintenance: null,
  currency: 'USD',
};

const INITIAL_FORM_STATE = {
  title: '',
  description: '',
  propertyType: Object.keys(PROPERTY_TYPE_CONFIG)[0] || '',
  listingMode: 'sale',
  ...CLEARED_PRICING_FIELDS,
  pricingModeChanged: false,
  typeSpecific: {},
  typeSpecificCleared: false,
  bedrooms: null,
  bathrooms: null,
  area: null,
  areaUnit: 'sqft',
  furnishing: '',
  amenities: [],
  photos: [],
  videos: [],
  tour360: null,
  address: '',
  latitude: null,
  longitude: null,
  neighborhoodNotes: '',
  wizardLastStep: 1,
  stage: 'draft',
  completenessScore: 0,
  completenessMissing: [],
  profanityFlagged: false,
  profanityReason: null,
};

const formReducer = (state, action) => {
  switch (action.type) {
    case 'change':
      return { ...state, [action.field]: action.value };
    case 'propertyTypeChange':
      return {
        ...state,
        propertyType: action.value,
        typeSpecific: {},
        typeSpecificCleared: true,
      };
    case 'listingModeChange':
      return {
        ...state,
        listingMode: action.value,
        ...CLEARED_PRICING_FIELDS,
        pricingModeChanged: true,
      };
    case 'hydrate':
      return { ...INITIAL_FORM_STATE, ...action.value };
    case 'save':
      return { ...state, ...action.value };
    default:
      return state;
  }
};

const clampStep = (value) => {
  const step = Number(value);
  return Number.isInteger(step) ? Math.min(7, Math.max(1, step)) : 1;
};

const parseCoordinate = (value, minimum, maximum) => {
  if (value === null || value === undefined || value === '') return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) &&
    coordinate >= minimum &&
    coordinate <= maximum
    ? coordinate
    : null;
};

/** Server-computed quality fields, copied into the form after each save. */
const qualityFrom = (property) => ({
  completenessScore: Number.isFinite(property?.completenessScore)
    ? property.completenessScore
    : 0,
  completenessMissing: Array.isArray(property?.completenessMissing)
    ? property.completenessMissing
    : [],
  profanityFlagged: Boolean(property?.profanityFlagged),
  profanityReason: property?.profanityReason || null,
});

const formStateFromProperty = (property) => ({
  ...INITIAL_FORM_STATE,
  title: property.title || '',
  description: property.description || '',
  propertyType: PROPERTY_TYPE_CONFIG[property.propertyType]
    ? property.propertyType
    : INITIAL_FORM_STATE.propertyType,
  listingMode: property.listingMode || property.listingType || 'sale',
  salePrice: property.salePrice ?? null,
  rentAmount: property.rentAmount ?? null,
  rentPeriod: property.rentPeriod || '',
  deposit: property.deposit ?? null,
  maintenance: property.maintenance ?? null,
  currency: property.currency || 'USD',
  pricingModeChanged: false,
  typeSpecific: property.typeSpecific || {},
  typeSpecificCleared: false,
  bedrooms: property.bedrooms ?? null,
  bathrooms: property.bathrooms ?? null,
  area: property.area ?? null,
  areaUnit: 'sqft',
  furnishing: property.furnishing || '',
  amenities: Array.isArray(property.amenities) ? property.amenities : [],
  photos: Array.isArray(property.photos) ? property.photos : [],
  videos: Array.isArray(property.videos) ? property.videos : [],
  tour360: property.tour360 || null,
  address: property.address || '',
  latitude: parseCoordinate(property.latitude, -90, 90),
  longitude: parseCoordinate(property.longitude, -180, 180),
  neighborhoodNotes: property.neighborhoodNotes || '',
  wizardLastStep: clampStep(property.wizardLastStep),
  stage: property.stage || 'draft',
  ...qualityFrom(property),
});

const stepTitles = {
  2: 'Property details',
  3: 'Pricing',
  4: 'Attributes & amenities',
  5: 'Photos',
  6: 'Location',
  7: 'Review & submit',
};

const stepDescriptions = {
  1: 'Start with the basics: a clear title, description, property type, and listing mode.',
  2: 'Add details specific to your selected property type.',
  3: 'Set a sale price or enter the rent amount and payment terms.',
  4: 'Add core property attributes and choose the amenities it offers.',
  5: 'Upload and arrange photos to showcase your property. Photos are optional.',
  6: 'Search for the address, place the map pin, and add neighborhood notes.',
  7: 'Review your listing and submit it for approval when everything looks right.',
};

export default function ListingWizard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useOutletContext();
  const [formState, dispatch] = useReducer(formReducer, INITIAL_FORM_STATE);
  const [listingId, setListingId] = useState(id || null);
  const [currentStep, setCurrentStep] = useState(1);
  const [loadedListingId, setLoadedListingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadFailure, setLoadFailure] = useState({ id: null, message: '' });
  const [saveError, setSaveError] = useState('');
  const [agentVerification, setAgentVerification] = useState(null);
  const [verificationLoading, setVerificationLoading] = useState(true);
  const [verificationError, setVerificationError] = useState('');
  const [verificationRefreshVersion, setVerificationRefreshVersion] =
    useState(0);
  const locationSavingRef = useRef(false);
  const submissionInFlightRef = useRef(false);
  const loadError = id && loadFailure.id === id ? loadFailure.message : '';
  const loading = Boolean(id && loadedListingId !== id && !loadError);
  const handleViewListings = useCallback(
    () => navigate('/my-listings'),
    [navigate],
  );

  const refreshVerification = useCallback(() => {
    setVerificationLoading(true);
    setVerificationError('');
    setVerificationRefreshVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    if (user && user.role !== 'seller') {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (!id) return undefined;

    let active = true;

    api
      .get(`/properties/${id}`)
      .then(({ data }) => {
        if (!active) return;
        const property = data?.property;
        if (!property) {
          throw new Error('Listing data was not returned by the server.');
        }
        const nextState = formStateFromProperty(property);
        dispatch({ type: 'hydrate', value: nextState });
        setListingId(property.id || id);
        setCurrentStep(
          nextState.stage === 'pending_review' ? 7 : nextState.wizardLastStep,
        );
        setLoadedListingId(id);
        setLoadFailure({ id, message: '' });
      })
      .catch((error) => {
        if (!active) return;
        setLoadFailure({
          id,
          message:
            error.response?.data?.message || 'Unable to load this listing.',
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (currentStep !== 7) return undefined;

    let active = true;

    api
      .get('/users/me/seller-verification')
      .then(({ data }) => {
        if (active) setAgentVerification(data?.verification || null);
      })
      .catch((error) => {
        if (!active) return;
        setVerificationError(
          error.response?.data?.message ||
            error.message ||
            'Unable to load seller verification status.',
        );
      })
      .finally(() => {
        if (active) setVerificationLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentStep, verificationRefreshVersion]);

  useEffect(() => {
    if (currentStep !== 7) return undefined;

    window.addEventListener('focus', refreshVerification);
    window.addEventListener('seller-verification-updated', refreshVerification);
    return () => {
      window.removeEventListener('focus', refreshVerification);
      window.removeEventListener(
        'seller-verification-updated',
        refreshVerification,
      );
    };
  }, [currentStep, refreshVerification]);

  const handleFieldChange = (field, value) => {
    if (field === 'propertyType' && value !== formState.propertyType) {
      dispatch({ type: 'propertyTypeChange', value });
    } else if (field === 'listingMode' && value !== formState.listingMode) {
      dispatch({ type: 'listingModeChange', value });
    } else {
      dispatch({ type: 'change', field, value });
    }
    if (saveError) setSaveError('');
  };

  const handleContinue = async (event) => {
    event.preventDefault();
    const title = formState.title.trim();
    if (!title) {
      setSaveError('Enter a listing title to continue.');
      return;
    }

    const payload = {
      title,
      description: formState.description.trim(),
      propertyType: formState.propertyType,
      listingMode: formState.listingMode,
      wizardLastStep: 2,
      ...(formState.pricingModeChanged ? CLEARED_PRICING_FIELDS : {}),
    };
    setSaving(true);
    setSaveError('');

    try {
      const { data } = listingId
        ? await api.patch(`/properties/${listingId}/draft`, payload)
        : await api.post('/properties/drafts', payload);
      const savedProperty = data?.property;
      const nextId = listingId || savedProperty?.id || savedProperty?._id;
      if (!nextId) {
        throw new Error('The saved listing did not include an ID.');
      }

      dispatch({
        type: 'save',
        value: {
          ...payload,
          description: formState.description,
          pricingModeChanged: false,
          stage: savedProperty?.stage || 'draft',
          ...qualityFrom(savedProperty),
        },
      });
      setListingId(nextId);
      setCurrentStep(2);
      if (!id) {
        navigate(`/listings/${nextId}/edit`, { replace: true });
      }
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to save this draft. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTypeSpecificNext = async () => {
    if (!listingId) {
      setSaveError('Save the listing basics before continuing.');
      return;
    }

    setSaving(true);
    setSaveError('');

    try {
      const { data } = await api.patch(`/properties/${listingId}/draft`, {
        typeSpecific: formState.typeSpecific || {},
        wizardLastStep: 3,
      });
      setCurrentStep(3);
      dispatch({
        type: 'save',
        value: { wizardLastStep: 3, ...qualityFrom(data?.property) },
      });
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to save these property details. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePricingNext = async () => {
    if (!listingId) {
      setSaveError('Save the listing basics before continuing.');
      return;
    }

    const pricingFields =
      formState.listingMode === 'sale'
        ? { salePrice: formState.salePrice === '' ? null : formState.salePrice }
        : {
            rentAmount:
              formState.rentAmount === '' ? null : formState.rentAmount,
            rentPeriod: formState.rentPeriod || null,
            deposit: formState.deposit === '' ? null : formState.deposit,
            maintenance:
              formState.maintenance === '' ? null : formState.maintenance,
          };
    const payload = { ...pricingFields, currency: formState.currency || 'USD', wizardLastStep: 4 };

    setSaving(true);
    setSaveError('');

    try {
      const { data } = await api.patch(`/properties/${listingId}/draft`, payload);
      dispatch({
        type: 'save',
        value: { ...payload, ...qualityFrom(data?.property) },
      });
      setCurrentStep(4);
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to save pricing. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAttributesNext = async () => {
    if (!listingId) {
      setSaveError('Save the listing basics before continuing.');
      return;
    }

    const payload = {
      bedrooms: formState.bedrooms === '' ? null : formState.bedrooms,
      bathrooms: formState.bathrooms === '' ? null : formState.bathrooms,
      area: formState.area === '' ? null : formState.area,
      areaUnit: 'sqft',
      furnishing: formState.furnishing || null,
      amenities: formState.amenities || [],
      wizardLastStep: 5,
    };

    setSaving(true);
    setSaveError('');

    try {
      const { data } = await api.patch(`/properties/${listingId}/draft`, payload);
      dispatch({
        type: 'save',
        value: { ...payload, ...qualityFrom(data?.property) },
      });
      setCurrentStep(5);
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to save property attributes. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleMediaNext = async () => {
    if (!listingId || formState.stage !== 'draft') return;

    setSaving(true);
    setSaveError('');

    try {
      const { data } = await api.patch(`/properties/${listingId}/draft`, {
        wizardLastStep: 6,
      });
      dispatch({
        type: 'save',
        value: { wizardLastStep: 6, ...qualityFrom(data?.property) },
      });
      setCurrentStep(6);
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to continue. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLocationNext = async (event) => {
    event.preventDefault();
    if (
      locationSavingRef.current ||
      !listingId ||
      formState.stage !== 'draft'
    ) {
      return;
    }

    const address = formState.address.trim();
    const latitude = parseCoordinate(formState.latitude, -90, 90);
    const longitude = parseCoordinate(formState.longitude, -180, 180);
    if (!address) {
      setSaveError('Enter an address to continue.');
      return;
    }
    if (latitude === null || longitude === null) {
      setSaveError('Select a valid location on the map to continue.');
      return;
    }

    locationSavingRef.current = true;
    setSaving(true);
    setSaveError('');
    setAgentVerification(null);
    setVerificationLoading(true);
    setVerificationError('');
    const payload = {
      address,
      latitude,
      longitude,
      neighborhoodNotes: formState.neighborhoodNotes.trim(),
      wizardLastStep: 7,
    };

    try {
      const { data } = await api.patch(`/properties/${listingId}/draft`, payload);
      dispatch({
        type: 'save',
        value: { ...payload, ...qualityFrom(data?.property) },
      });
      setCurrentStep(7);
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to save the location. Please try again.',
      );
    } finally {
      locationSavingRef.current = false;
      setSaving(false);
    }
  };

  const handleSubmitListing = async () => {
    if (
      submissionInFlightRef.current ||
      !listingId ||
      formState.stage !== 'draft' ||
      agentVerification?.status !== 'approved' ||
      getMissingListingFields(formState).blocking.length > 0
    ) {
      return false;
    }

    submissionInFlightRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const { data } = await api.post(`/properties/${listingId}/submit`, {});
      dispatch({
        type: 'save',
        value: { stage: data?.property?.stage || 'pending_review' },
      });
      return true;
    } catch (error) {
      setSaveError(
        error.response?.data?.message ||
          error.message ||
          'Unable to submit this listing. Please try again.',
      );
      return false;
    } finally {
      submissionInFlightRef.current = false;
      setSaving(false);
    }
  };

  const readOnly = formState.stage !== 'draft';
  const isReviewStep = currentStep === 7;
  const pageTitle = isReviewStep
    ? 'Review your listing'
    : id
      ? 'Edit your listing'
      : 'Create a listing';
  const pageDescription = isReviewStep
    ? formState.stage === 'pending_review'
      ? 'Your listing is pending review. Its details are read-only while the review is in progress.'
      : readOnly
        ? 'Review the submitted listing details below.'
        : 'Check your details before submitting your listing for review.'
    : stepDescriptions[currentStep];

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-20 pt-24 sm:px-8 lg:px-12"
      >
        <div className="relative mx-auto w-full max-w-5xl">
          <Link
            to="/my-listings"
            className="mb-6 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 shadow-sm transition-colors hover:border-neutral-300 hover:text-neutral-900 min-[1400px]:absolute min-[1400px]:right-full min-[1400px]:top-0 min-[1400px]:mb-0 min-[1400px]:mr-4"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back to my listings
          </Link>

          <header className="mb-6 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-600">
              Seller workspace
            </p>
            <h1 className="font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
              {pageTitle}
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-neutral-600">
              {pageDescription}
            </p>
          </header>

          <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-9">
            {readOnly && (
              <div
                className="mb-7 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                role="status"
              >
                <span>
                  This listing is {formState.stage.replace('_', ' ')} and is
                  read-only.
                </span>
              </div>
            )}

            {loadError ? (
              <div className="space-y-4" role="alert">
                <p className="text-sm text-red-700">{loadError}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate(0)}
                  className="h-10 rounded-full border-neutral-300 px-5 text-neutral-700"
                >
                  Try again
                </Button>
              </div>
            ) : loading ? (
              <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-neutral-600">
                <LoaderCircle
                  className="animate-spin text-sky-600"
                  size={18}
                  aria-hidden="true"
                />
                <span role="status">Loading listing…</span>
              </div>
            ) : (
              <div className="space-y-8">
                <div className="rounded-2xl border border-neutral-100 bg-neutral-50/70 p-4 sm:p-5">
                  <WizardProgress currentStep={currentStep} />
                </div>

              {currentStep === 1 ? (
                <Step1Basics
                  formState={formState}
                  onChange={handleFieldChange}
                  onContinue={handleContinue}
                  disabled={saving || readOnly}
                  saving={saving}
                  error={saveError}
                />
              ) : currentStep === 2 ? (
                <Step2TypeSpecific
                  formState={formState}
                  onChange={handleFieldChange}
                  onBack={() => setCurrentStep(1)}
                  onNext={handleTypeSpecificNext}
                  disabled={saving || readOnly}
                  saving={saving}
                  error={saveError}
                  typeSpecificCleared={formState.typeSpecificCleared}
                />
              ) : currentStep === 3 ? (
                <Step3Pricing
                  formState={formState}
                  onChange={handleFieldChange}
                  onBack={() => setCurrentStep(2)}
                  onNext={handlePricingNext}
                  disabled={saving || readOnly}
                  saving={saving}
                  error={saveError}
                />
              ) : currentStep === 4 ? (
                <Step4Attributes
                  formState={formState}
                  onChange={handleFieldChange}
                  onBack={() => setCurrentStep(3)}
                  onNext={handleAttributesNext}
                  disabled={saving || readOnly}
                  saving={saving}
                  error={saveError}
                />
              ) : currentStep === 5 ? (
                <Step5Media
                  listingId={listingId}
                  photos={formState.photos}
                  videos={formState.videos}
                  tour360={formState.tour360}
                  onPhotosChange={(photos) =>
                    handleFieldChange('photos', photos)
                  }
                  onVideosChange={(videos) =>
                    handleFieldChange('videos', videos)
                  }
                  onTour360Change={(tour360) =>
                    handleFieldChange('tour360', tour360)
                  }
                  isDraft={formState.stage === 'draft'}
                  disabled={saving || readOnly}
                  saving={saving}
                  error={saveError}
                  onBack={() => setCurrentStep(4)}
                  onNext={handleMediaNext}
                />
              ) : currentStep === 6 ? (
                <Step6Location
                  formState={formState}
                  onChange={handleFieldChange}
                  disabled={saving || readOnly}
                  saving={saving}
                  error={saveError}
                  onBack={() => setCurrentStep(5)}
                  onNext={handleLocationNext}
                />
              ) : currentStep === 7 ? (
                <Step7Review
                  formState={formState}
                  agentVerification={agentVerification}
                  verificationLoading={verificationLoading}
                  verificationError={verificationError}
                  onBack={() => setCurrentStep(6)}
                  onSubmit={handleSubmitListing}
                  onViewListings={handleViewListings}
                  submitting={saving}
                  submitError={saveError}
                  readOnly={readOnly}
                />
              ) : (
                <section
                  className="min-h-56 rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center sm:p-8"
                  aria-labelledby="step-placeholder-title"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                    Step {currentStep}
                  </p>
                  <h2
                    id="step-placeholder-title"
                    className="mt-2 font-serif text-2xl font-semibold text-neutral-900"
                  >
                    {stepTitles[currentStep] || 'Listing details'}
                  </h2>
                  <p className="mt-3 text-sm text-neutral-600">
                    This step will be available in a later update.
                  </p>
                </section>
              )}
            </div>
          )}
        </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
