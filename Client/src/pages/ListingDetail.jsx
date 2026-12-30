import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  MapPin,
  Paperclip,
  X,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { lazy, Suspense } from 'react';
const ListingMap = lazy(() => import('@/components/listing/ListingMap'));
import SaveButton from '@/components/shared/SaveButton';
import ReportModal from '@/components/shared/ReportModal';
import { useToast } from '@/components/shared/useToast';
import { useAuth } from '@/components/AuthProvider';
import { useCurrency } from '@/components/CurrencyProvider';
import Seo from '@/components/shared/Seo';
import JsonLd from '@/components/shared/JsonLd';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';
import VerifiedAgentBadge from '@/components/shared/VerifiedAgentBadge';
import VerifiedListingBadge from '@/components/shared/VerifiedListingBadge';
import ReviewsSection from '@/components/reviews/ReviewsSection';
import ReviewStars from '@/components/reviews/ReviewStars';
import api from '@/lib/api';
import { recordListingView } from '@/lib/recentlyViewed';
import { useComparison } from '@/hooks/useComparison';
import {
  formatArea,
  formatListingPrice,
  listingModeLabel,
} from '@/lib/listingFormat';
import { formatDate as formatLocaleDate, formatCurrency } from '@/lib/format';
import { convert } from '@/lib/currency';
import { prettify } from '@/lib/searchParams';

const galleryUrls = (listing) => {
  const photos = (listing.photos || [])
    .filter((photo) => (photo.category || 'photo') === 'photo')
    .map((photo) => photo.cardUrl || photo.thumbnailUrl || photo.url)
    .filter(Boolean);
  if (photos.length > 0) return photos;
  return listing.coverPhotoUrl ? [listing.coverPhotoUrl] : [];
};

const formatDate = (value) => (value ? formatLocaleDate(value, undefined, { dateStyle: 'medium' }) : null);

const hasCoordinates = (latitude, longitude) =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude) &&
  longitude >= -180 &&
  longitude <= 180;

const navButtonClasses =
  'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-neutral-900 shadow-md backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:cursor-not-allowed disabled:opacity-40';

function Gallery({ photos, title, onOpen }) {
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const active = count > 0 ? Math.min(index, count - 1) : 0;

  const step = (delta) =>
    setIndex((current) => {
      const base = count > 0 ? Math.min(current, count - 1) : 0;
      return (base + delta + count) % count;
    });

  useEffect(() => {
    if (count < 2) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      setIndex((current) => {
        const base = Math.min(current, count - 1);
        return (base + delta + count) % count;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [count]);

  if (count === 0) {
    return (
      <div className="flex aspect-3/2 flex-col items-center justify-center gap-2 rounded-2xl bg-neutral-100 text-neutral-500">
        <ImageOff size={26} aria-hidden="true" />
        <span className="text-xs uppercase tracking-[0.18em]">
          Photos coming soon
        </span>
      </div>
    );
  }

  return (
    <div>
      <div
        className="group relative overflow-hidden rounded-2xl bg-neutral-100"
        role="region"
        aria-roledescription="carousel"
        aria-label={`${title} photos`}
      >
        <div className="aspect-3/2 max-h-[540px] w-full cursor-pointer">
          <img
            key={photos[active]}
            src={photos[active]}
            alt={`${title} photo ${active + 1} of ${count}`}
            decoding="async"
            className="h-full w-full object-cover"
            onClick={() => onOpen?.(active)}
          />
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous photo"
              className={`${navButtonClasses} left-3 sm:left-4`}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next photo"
              className={`${navButtonClasses} right-3 sm:right-4`}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-neutral-950/60 px-3 py-1 text-xs font-medium tabular-nums text-white backdrop-blur sm:bottom-4 sm:right-4">
              {active + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {photos.map((url, position) => (
            <button
              key={`${url}-${position}`}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === active}
              className={`aspect-3/2 w-24 shrink-0 overflow-hidden rounded-lg bg-neutral-100 ring-2 transition ${
                position === active
                  ? 'ring-neutral-900'
                  : 'opacity-65 ring-transparent hover:opacity-100'
              }`}
            >
              <img src={url} alt="" loading="lazy" decoding="async" width="96" height="64" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DetailList({ rows }) {
  if (rows.length === 0) return null;
  const half = Math.ceil(rows.length / 2);
  const columns = [rows.slice(0, half), rows.slice(half)];

  return (
    <dl className="grid gap-x-12 sm:grid-cols-2">
      {columns.map((column, columnIndex) => (
        <div
          key={columnIndex}
          className="divide-y divide-neutral-100 border-b border-neutral-100 last:border-b-0 sm:border-b-0"
        >
          {column.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-6 py-3.5"
            >
              <dt className="text-sm text-neutral-500">{label}</dt>
              <dd className="text-right text-sm font-medium text-neutral-900">
                {value}
              </dd>
            </div>
          ))}
        </div>
      ))}
    </dl>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { currency: displayCurrency } = useCurrency();
  const offersEnabled = useFeatureFlag('enable_offers');
  const comparisonEnabled = useFeatureFlag('enable_comparison');
  const richMediaEnabled = useFeatureFlag('enable_rich_media');
  const comparison = useComparison();
  // The loaded id doubles as the loading flag, so the effect never sets state
  // synchronously: until the response for this id arrives we are loading.
  const [request, setRequest] = useState({
    id: null,
    listing: null,
    error: '',
    notFound: false,
  });
  const listing = request.id === id ? request.listing : null;
  const [reportOpen, setReportOpen] = useState(false);
  const [reported, setReported] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [viewMode, setViewMode] = useState('in_person');
  const [viewNote, setViewNote] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [contactBody, setContactBody] = useState('');
  const [contactFiles, setContactFiles] = useState([]);
  const [contactSending, setContactSending] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerConditions, setOfferConditions] = useState('');
  const [offerValidity, setOfferValidity] = useState('');
  const [offerMinValidity, setOfferMinValidity] = useState('');
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [pendingOffer, setPendingOffer] = useState(null);
  const [agentPendingCount, setAgentPendingCount] = useState(0);
  const [lightbox, setLightbox] = useState({
    open: false,
    images: [],
    index: 0,
  });
  const openLightbox = (images, index = 0) =>
    setLightbox({ open: true, images, index });
  const closeLightbox = () =>
    setLightbox((current) => ({ ...current, open: false }));
  const stepLightbox = (delta) =>
    setLightbox((current) => ({
      ...current,
      index:
        current.images.length > 0
          ? (current.index + delta + current.images.length) %
            current.images.length
          : 0,
    }));

  const handleBlock = async () => {
    if (!listing?.agentId || blocked) return;
    const agentName = listing.agentName || 'this agent';
    setBlocking(true);
    try {
      await api.post(`/blocks/${listing.agentId}`);
      setBlocked(true);
      showToast({
        type: 'success',
        title: 'Blocked',
        description: `You won't see ${agentName}'s listings in search.`,
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not block',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to block this user.',
      });
    } finally {
      setBlocking(false);
    }
  };
  const openContact = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const { data } = await api.get('/inquiries');
      const existing = (data.threads || []).find((thread) => {
        const lid = thread.listingId?._id || thread.listingId;
        return String(lid) === String(id);
      });
      if (existing) {
        navigate(`/messages/${existing._id}`);
        return;
      }
    } catch {
      // ignore; fall through to composer
    }
    setContactOpen(true);
  };

  const submitContact = async () => {
    if (!contactBody.trim() || contactSending) return;
    if (contactFiles.length > 3) {
      showToast({ type: 'error', title: 'Too many files', description: 'You can attach at most 3 files.' });
      return;
    }
    contactFiles.forEach((file) => {
      if (file.size > 10 * 1024 * 1024) {
        showToast({ type: 'error', title: 'File too large', description: 'Each file must be 10 MB or smaller.' });
      }
    });
    setContactSending(true);
    try {
      const formData = new FormData();
      formData.append('listingId', id);
      formData.append('body', contactBody.trim());
      contactFiles.forEach((file) => formData.append('attachments', file));
      const { data } = await api.post('/inquiries', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setContactOpen(false);
      setContactBody('');
      setContactFiles([]);
      showToast({
        type: 'success',
        title: 'Message sent',
        description: 'The agent will reply to your inquiry.',
      });
      navigate(`/messages/${data.thread._id}`);
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not send',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to send your message.',
      });
    } finally {
      setContactSending(false);
    }
  };

  const openSchedule = async () => {
    if (!user) { navigate('/login'); return; }
    setScheduleOpen(true);
    try {
      const from = new Date().toISOString().slice(0, 10);
      const to = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      const { data } = await api.get(`/agent/${listing.agentId}/available-slots?from=${from}&to=${to}`);
      setSlots(data.slots || []);
    } catch (e) {
      showToast({ type: 'error', title: 'Could not load slots', description: e.response?.data?.message || e.message });
    }
  };
  const submitSchedule = async () => {
    if (!selectedSlot) return;
    setScheduling(true);
    try {
      const { data } = await api.post('/appointments', {
        listingId: listing.id,
        scheduledAt: selectedSlot,
        mode: viewMode,
        note: viewNote || undefined,
      });
      setScheduleOpen(false);
      navigate(`/appointments/${data.appointment._id}`);
    } catch (e) {
      showToast({ type: 'error', title: 'Could not request', description: e.response?.data?.message || e.message });
    } finally {
      setScheduling(false);
    }
  };

  useEffect(() => {
    if (!user || !listing?.agentId) return undefined;
    let active = true;
    api
      .get('/blocks/me')
      .then(({ data }) => {
        if (!active) return;
        const blocks = data.blocks || data.blockedUsers || [];
        setBlocked(
          blocks.some((block) => {
            const blockedId =
              block.blockedUserId?._id ||
              block.blockedUserId?.id ||
              block.blockedUserId;
            return String(blockedId) === String(listing.agentId);
          }),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?._id, listing?.agentId]);

  useEffect(() => {
    if (
      !user ||
      (user.role !== 'seller' && user.role !== 'admin') ||
      !listing?.id ||
      String(user._id) !== String(listing.agentId)
    ) {
      return undefined;
    }
    let active = true;
    api
      .get(`/offers?listingId=${listing.id}&status=pending`)
      .then(({ data }) => {
        if (active) setAgentPendingCount((data.offers || []).length);
      })
      .catch(() => {
        if (active) setAgentPendingCount(0);
      });
    return () => {
      active = false;
    };
  }, [user?._id, id, listing?.agentId]);

  useEffect(() => {
    if (!user || user.role !== 'buyer' || !listing?.id) {
      return undefined;
    }
    let active = true;
    api
      .get(`/offers?listingId=${listing.id}&status=pending`)
      .then(({ data }) => {
        if (active) setPendingOffer((data.offers || [])[0] || null);
      })
      .catch(() => {
        if (active) setPendingOffer(null);
      });
    return () => {
      active = false;
    };
  }, [user?._id, id]);

  const openOffer = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const now = Date.now();
    const defaultValidity = new Date(now + 7 * 24 * 60 * 60 * 1000);
    setOfferMinValidity(new Date(now + 60 * 60 * 1000).toISOString().slice(0, 16));
    setOfferAmount('');
    setOfferConditions('');
    setOfferValidity(defaultValidity.toISOString().slice(0, 16));
    setOfferOpen(true);
  };

  const submitOffer = async () => {
    if (offerSubmitting || !listing) return;
    const amount = Number(offerAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast({
        type: 'error',
        title: 'Invalid amount',
        description: 'Enter an offer amount greater than 0.',
      });
      return;
    }
    if (!offerValidity) {
      showToast({
        type: 'error',
        title: 'Validity required',
        description: 'Choose when the offer expires.',
      });
      return;
    }
    setOfferSubmitting(true);
    try {
      const { data } = await api.post('/offers', {
        listingId: listing.id,
        offerAmount: amount,
        conditions: offerConditions.trim() || undefined,
        validityUntil: new Date(offerValidity).toISOString(),
      });
      setOfferOpen(false);
      setPendingOffer(data.offer);
      showToast({
        type: 'success',
        title: 'Offer submitted',
        description: 'The agent will review your offer.',
      });
      navigate(`/offers/${data.offer._id}`);
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not submit offer',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to submit your offer.',
      });
    } finally {
      setOfferSubmitting(false);
    }
  };

  useEffect(() => {
    if (!lightbox.open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeLightbox();
      if (event.key === 'ArrowLeft') stepLightbox(-1);
      if (event.key === 'ArrowRight') stepLightbox(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox.open]);

  useEffect(() => {
    if (!contactOpen && !scheduleOpen && !offerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (contactOpen) setContactOpen(false);
      if (scheduleOpen) setScheduleOpen(false);
      if (offerOpen) setOfferOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contactOpen, scheduleOpen, offerOpen]);

  const loading = request.id !== id;
  const { error, notFound } = request;

  useEffect(() => {
    let active = true;

    api
      .get(`/listings/${id}`)
      .then(({ data }) => {
        if (active) {
          setRequest({ id, listing: data.listing, error: '', notFound: false });
          // Recent means "opened the listing", so it is recorded here only.
          recordListingView(id);
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setRequest({
          id,
          listing: null,
          error:
            requestError.response?.status === 404
              ? ''
              : requestError.response?.data?.message ||
                requestError.message ||
                'Unable to load this listing.',
          notFound: requestError.response?.status === 404,
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  const photos = listing ? galleryUrls(listing) : [];
  const floorPlans = listing
    ? (listing.photos || []).filter(
        (photo) => photo.category === 'floorplan',
      )
    : [];
  const videos = listing?.videos || [];
  const tour360 = listing?.tour360 || null;
  const area = listing ? formatArea(listing.area, listing.areaUnit) : null;
  const listedOn = listing ? formatDate(listing.approvedAt) : null;
  const isRent = listing?.listingMode === 'rent';
  const address = listing?.address || null;
  const reference = listing ? listing.id.slice(-6).toUpperCase() : null;
  const hasMap =
    listing && hasCoordinates(listing.latitude, listing.longitude);

  const mapLink =
    listing && !loading
      ? hasMap
        ? `https://www.google.com/maps/search/?api=1&query=${listing.latitude},${listing.longitude}`
        : address
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
          : null
      : null;

  // Only facts that are not already stated in the header, sidebar or map.
  const detailRows = listing
    ? [
        ['Property type', listing.propertyType ? prettify(listing.propertyType) : null],
        [
          'Bedrooms',
          Number.isFinite(listing.bedrooms) ? String(listing.bedrooms) : null,
        ],
        [
          'Bathrooms',
          Number.isFinite(listing.bathrooms) ? String(listing.bathrooms) : null,
        ],
        ['Area', area],
        ['Furnishing', listing.furnishing ? prettify(listing.furnishing) : null],
        isRent && Number.isFinite(listing.deposit)
          ? ['Deposit', formatListingPrice(listing.deposit, { fromCurrency: listing.currency || 'USD', toCurrency: displayCurrency })]
          : null,
        isRent && Number.isFinite(listing.maintenance)
          ? ['Maintenance', formatListingPrice(listing.maintenance, { fromCurrency: listing.currency || 'USD', toCurrency: displayCurrency })]
          : null,
        ['Listed', listedOn],
        ['Reference', reference],
      ].filter((row) => row && row[1])
    : [];

  return (
    <div className="min-h-screen bg-white">
      {listing && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'RealEstateListing',
            name: listing.title,
            description: listing.description || undefined,
            url: window.location.href,
            image: Array.isArray(listing.photos)
              ? listing.photos
                  .map((p) => p?.cardUrl || p?.url)
                  .filter(Boolean)
              : listing.coverPhotoUrl
                ? [listing.coverPhotoUrl]
                : undefined,
            address: listing.address
              ? {
                  '@type': 'PostalAddress',
                  streetAddress: listing.address,
                }
              : undefined,
            numberOfRooms: Number.isFinite(listing.bedrooms)
              ? listing.bedrooms
              : undefined,
            floorSize: Number.isFinite(listing.area)
              ? {
                  '@type': 'QuantitativeValue',
                  value: listing.area,
                  unitCode: listing.areaUnit === 'sqm' ? 'MTK' : 'FTK',
                }
              : undefined,
            datePosted: listing.approvedAt || listing.createdAt || undefined,
            offers: Number.isFinite(listing.price)
              ? {
                  '@type': 'Offer',
                  price: listing.price,
                  priceCurrency: listing.currency || 'USD',
                  availability:
                    listing.stage === 'active'
                      ? 'https://schema.org/InStock'
                      : 'https://schema.org/OutOfStock',
                }
              : undefined,
          }}
        />
      )}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Search',
              item: `${window.location.origin}/search`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: listing?.title || 'Listing',
              item: window.location.href,
            },
          ],
        }}
      />
      <Seo
        title={listing ? `${listing.title} — PropVista` : 'Listing — PropVista'}
        description={
          listing
            ? `${listing.title} in ${listing.address || 'India'}. ${formatListingPrice(
                listing.price,
                {
                  mode: listing.listingMode,
                  rentPeriod: listing.rentPeriod,
                  fromCurrency: listing.currency || 'USD',
                  toCurrency: displayCurrency,
                },
              )}`
            : 'View listing details on PropVista.'
        }
        image={
          listing?.coverPhotoUrl || '/properties/property-01.avif'
        }
        type="article"
        robots={
          listing?.stage === 'active' ? 'index, follow' : 'noindex, nofollow'
        }
      />
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-24 pt-28">
        {/* Back returns to the exact search URL (filters, page, map view). */}
        <Link
          to="/search"
          onClick={(event) => {
            if (location.key && location.key !== 'default') {
              event.preventDefault();
              navigate(-1);
            }
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-900"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to search
        </Link>

        {loading && (
          <p role="status" className="py-24 text-center text-sm text-neutral-500">
            Loading listing…
          </p>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {!loading && notFound && (
          <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-20 text-center">
            <h1 className="font-serif text-3xl font-semibold text-neutral-900">
              This listing is no longer available
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-neutral-500">
              It may have been withdrawn, sold, or rented. Only live listings
              appear on PlotVista.
            </p>
            <Link
              to="/search"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
            >
              Browse live listings
            </Link>
          </div>
        )}

        {!loading && listing && (
          <article className="mt-5">
            <header className="border-b border-neutral-200 pb-8">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                {listingModeLabel(listing.listingMode)}
              </p>
              <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-neutral-900 sm:text-5xl">
                {listing.title}
              </h1>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-neutral-500">
                <MapPin size={15} aria-hidden="true" />
                {address || 'Location available on request'}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <VerifiedAgentBadge verified={listing.isVerifiedAgent} />
                <VerifiedListingBadge verified={listing.isVerifiedListing} />
                {agentPendingCount > 0 && (
                  <Link
                    to={`/agent/offers?listingId=${listing.id}`}
                    className="inline-flex items-center rounded-full bg-sky-600 px-3 py-1 text-xs font-medium text-white hover:bg-sky-700"
                  >
                    {agentPendingCount} pending offer
                    {agentPendingCount === 1 ? '' : 's'}
                  </Link>
                )}
              </div>
              {listing.reviewSummary?.reviewCount > 0 && (
                <div className="mt-3 flex items-center gap-2 text-sm text-neutral-600">
                  <ReviewStars value={Math.round(listing.reviewSummary.averageRating || 0)} />
                  <span className="font-medium text-neutral-900">
                    {(listing.reviewSummary.averageRating || 0).toFixed(1)}
                  </span>
                  <span>· {listing.reviewSummary.reviewCount} reviews</span>
                </div>
              )}
            </header>

            <div className="mt-8">
              <Gallery
                key={listing.id}
                photos={photos}
                title={listing.title}
                onOpen={(index) => openLightbox(photos, index)}
              />
            </div>

            {videos.length > 0 && richMediaEnabled && (
              <section className="mt-8">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Video
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {videos.map((video) => (
                    <figure
                      key={video.id || video.url}
                      className="overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <video
                        src={video.url}
                        poster={video.thumbnailUrl}
                        controls
                        preload="metadata"
                        title={video.caption || 'Listing video'}
                        className="aspect-video w-full bg-black"
                      />
                      {video.caption && (
                        <figcaption className="px-4 py-2 text-sm text-neutral-600">
                          {video.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {tour360 && richMediaEnabled && (
              <section className="mt-8">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  360° Virtual Tour
                </h2>
                {tour360.caption && (
                  <p className="mt-2 text-sm text-neutral-600">
                    {tour360.caption}
                  </p>
                )}
                <div className="mt-4 aspect-video overflow-hidden rounded-2xl border border-neutral-200 bg-black">
                  <iframe
                    src={tour360.embedUrl}
                    title="360 virtual tour"
                    className="h-full w-full"
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <a
                  href={tour360.embedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
                >
                  Open tour in a new tab
                </a>
              </section>
            )}

            {floorPlans.length > 0 && richMediaEnabled && (
              <section className="mt-8">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Floor Plans
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {floorPlans.map((floorPlan) => (
                    <figure
                      key={floorPlan.id || floorPlan.url}
                      className="overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <img
                        src={floorPlan.cardUrl || floorPlan.url}
                        alt={floorPlan.caption || 'Floor plan'}
                        loading="lazy"
                        className="h-full w-full cursor-pointer object-contain"
                        onClick={() =>
                          openLightbox(
                            floorPlans.map(
                              (item) => item.cardUrl || item.url,
                            ),
                            floorPlans.findIndex(
                              (item) =>
                                (item.id || item.url) ===
                                (floorPlan.id || floorPlan.url),
                            ),
                          )
                        }
                      />
                      {floorPlan.caption && (
                        <figcaption className="px-4 py-2 text-sm text-neutral-600">
                          {floorPlan.caption}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {detailRows.length > 0 && (
              <section className="mt-8 rounded-2xl border border-neutral-200 px-6 py-3 sm:px-8">
                <DetailList rows={detailRows} />
              </section>
            )}

            <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="space-y-10">
                {listing.description && (
                  <section className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 pl-7 sm:p-8 sm:pl-9">
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-6 left-0 w-[3px] rounded-full bg-sky-600"
                    />
                    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                      About this property
                    </p>
                    <h2 className="mt-2 font-serif text-2xl font-semibold text-neutral-900">
                      The space, in the owner's words
                    </h2>
                    <div className="mt-4 space-y-4">
                      {listing.description
                        .split(/\n\s*\n/)
                        .filter((paragraph) => paragraph.trim())
                        .map((paragraph, index) => (
                          <p
                            key={index}
                            className={`whitespace-pre-wrap leading-7 ${
                              index === 0
                                ? 'text-[17px] text-neutral-700'
                                : 'text-[15px] text-neutral-600'
                            }`}
                          >
                            {paragraph.trim()}
                          </p>
                        ))}
                    </div>
                  </section>
                )}

                {listing.neighborhoodNotes && (
                  <section className="relative overflow-hidden rounded-3xl bg-sky-600 p-6 text-white sm:p-8">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-14 -top-14 size-44 rounded-full bg-white/5"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-20 -left-10 size-52 rounded-full bg-white/[0.03]"
                    />
                    <div className="relative">
                      <div className="flex items-center gap-2 text-white/80">
                        <MapPin size={14} aria-hidden="true" />
                        <p className="text-[11px] font-medium uppercase tracking-[0.18em]">
                          {address || 'Local area'}
                        </p>
                      </div>
                      <h2 className="mt-2 font-serif text-2xl font-semibold text-white">
                        The neighborhood
                      </h2>
                      <p className="mt-4 whitespace-pre-wrap text-[15px] leading-7 text-white/90">
                        {listing.neighborhoodNotes}
                      </p>
                    </div>
                  </section>
                )}

                {(listing.amenities || []).length > 0 && (
                  <section className="rounded-3xl border border-neutral-200 bg-neutral-50/60 p-6 sm:p-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                        Amenities
                      </h2>
                      <span className="text-xs font-medium text-neutral-500">
                        {listing.amenities.length} included
                      </span>
                    </div>
                    <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {listing.amenities.map((amenity) => (
                        <li
                          key={amenity}
                          className="flex items-center gap-2.5 rounded-xl border border-neutral-200/80 bg-white px-3.5 py-2.5 text-sm text-neutral-700 transition-colors hover:border-neutral-300"
                        >
                          <span
                            aria-hidden="true"
                            className="grid size-5 shrink-0 place-items-center rounded-full bg-sky-600 text-white"
                          >
                            <Check size={12} strokeWidth={3} />
                          </span>
                          {prettify(amenity)}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <ReviewsSection listingId={listing.id} summary={listing.reviewSummary} />

                <section>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                      Location
                    </h2>
                    {mapLink && (
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
                      >
                        Open in Google Maps
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-neutral-500">
                    {address || 'Exact address available on request.'}
                  </p>
                  {hasMap ? (
                    <div className="mt-4">
                      <Suspense fallback={null}>
                        <ListingMap
                        latitude={listing.latitude}
                        longitude={listing.longitude}
                        title={listing.title}
                        address={address}
                      />
                      </Suspense>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-8 text-center text-sm text-neutral-500">
                      The agent has not placed a map pin for this listing yet.
                    </p>
                  )}
                </section>
              </div>

              <aside className="order-first self-start lg:order-none lg:sticky lg:top-24">
                <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                    {isRent ? 'Monthly rent' : 'Asking price'}
                  </p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
                    {formatListingPrice(listing.price, {
                      mode: listing.listingMode,
                      rentPeriod: listing.rentPeriod,
                      fromCurrency: listing.currency || 'USD',
                      toCurrency: displayCurrency,
                    })}
                  </p>
                  {listing.currency && listing.currency !== displayCurrency && (
                    <p className="mt-1 text-xs text-neutral-500">
                      Original:{' '}
                      {formatCurrency(listing.price, listing.currency)}
                    </p>
                  )}

                  <div className="mt-5 space-y-2.5 border-t border-neutral-100 pt-5">
                    <Link
                      to="/search"
                      className="inline-flex h-11 w-full items-center justify-center rounded-full bg-sky-600 text-sm font-medium text-white transition-colors hover:bg-sky-700"
                    >
                                              See similar listings
                    </Link>
                    <SaveButton
                      listingId={listing.id}
                      title={listing.title}
                      variant="detail"
                    />
                    {listing.stage === 'active' && comparisonEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          if (comparison.items.includes(String(listing.id))) {
                            comparison.remove(listing.id);
                          } else {
                            comparison.add(listing.id);
                          }
                        }}
                        disabled={
                          !comparison.items.includes(String(listing.id)) &&
                          comparison.isFull
                        }
                        title={
                          !comparison.items.includes(String(listing.id)) && comparison.isFull
                            ? 'Comparison full (4/4)'
                            : undefined
                        }
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {comparison.items.includes(String(listing.id))
                          ? 'Added to compare'
                          : 'Add to compare'}
                      </button>
                    )}
                    {listing.agentEmail && (
                      <p className="mt-2 text-xs text-neutral-500">
                        Contact: {listing.agentEmail}
                        {!listing.contactVisible && (
                          <span className="ml-1 text-neutral-500">
                            (visible after sign in)
                          </span>
                        )}
                      </p>
                    )}

                    {user?.role === 'buyer' &&
                      listing?.stage === 'active' &&
                      offersEnabled &&
                      String(user._id) !== String(listing.agentId) &&
                      !blocked && (
                        <div className="mt-4">
                          {pendingOffer ? (
                            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700">
                              <p>
                                You have a pending offer:{' '}
                                <span className="font-medium text-neutral-900">
                                  {formatCurrency(
                                    pendingOffer.offerAmount,
                                    pendingOffer.currency || 'USD',
                                  )}
                                </span>
                                {pendingOffer.currency &&
                                  pendingOffer.currency !== displayCurrency && (
                                    <span className="ml-1 text-xs text-neutral-500">
                                      (~
                                      {formatCurrency(
                                        convert(
                                          pendingOffer.offerAmount,
                                          pendingOffer.currency,
                                          displayCurrency,
                                        ),
                                        displayCurrency,
                                      )}
                                      )
                                    </span>
                                  )}
                              </p>
                              <Link
                                to={`/offers/${pendingOffer._id}`}
                                className="mt-2 inline-flex text-sm font-medium text-neutral-900 underline underline-offset-4"
                              >
                                View offer
                              </Link>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={openOffer}
                              className="inline-flex h-9 w-full items-center justify-center rounded-full bg-sky-600 text-xs font-medium text-white transition-colors hover:bg-sky-700"
                            >
                              Make an offer
                            </button>
                          )}
                        </div>
                      )}

                    <div className="mt-4 space-y-2">
                      {user ? (
                        <>
                        <button
                          type="button"
                          onClick={openContact}
                          className="inline-flex h-9 w-full items-center justify-center rounded-full bg-sky-600 text-xs font-medium text-white transition-colors hover:bg-sky-700"
                        >
                          Contact agent
                        </button>
                        <button
                          type="button"
                          onClick={openSchedule}
                          className="inline-flex h-9 w-full items-center justify-center rounded-full border border-neutral-300 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
                        >
                          Schedule viewing
                        </button>
                        </>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <Link
                            to="/login"
                            className="inline-flex h-9 w-full items-center justify-center rounded-full border border-neutral-300 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
                          >
                            Log in to message this agent
                          </Link>
                          <Link
                            to="/signup"
                            className="inline-flex h-9 w-full items-center justify-center rounded-full bg-sky-600 text-xs font-medium text-white transition-colors hover:bg-sky-700"
                          >
                            Sign up to contact this agent
                          </Link>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setReportOpen(true)}
                        disabled={reported}
                        className="inline-flex h-9 flex-1 items-center justify-center rounded-full border border-neutral-300 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
                      >
                        {reported ? 'Reported' : 'Report listing'}
                      </button>
                      {listing.agentId && (
                        <button
                          type="button"
                          onClick={handleBlock}
                          disabled={blocked || blocking}
                          className="inline-flex h-9 flex-1 items-center justify-center rounded-full border border-neutral-300 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
                        >
                          {blocked
                            ? 'Blocked'
                            : blocking
                              ? 'Blocking…'
                              : 'Block agent'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-xs leading-5 text-neutral-500">
                    <span className="flex items-center gap-2">
                      Listed by{' '}
                      {listing.agentId ? (
                        <Link to={`/agents/${listing.agentId}`} className="underline underline-offset-2">
                          {listing.agentName || 'a PlotVista agent'}
                        </Link>
                      ) : (
                        listing.agentName || 'a PlotVista agent'
                      )}
                      .
                      <VerifiedAgentBadge verified={listing.isVerifiedAgent} />
                    </span>
                    <span className="text-right text-neutral-400">
                      Only live listings appear on PlotVista.
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          </article>
        )}
      </main>
                {lightbox.open && lightbox.images.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
        >
          <button
            type="button"
            aria-label="Close"
            onClick={closeLightbox}
            className="absolute right-4 top-4 rounded-full bg-white/90 p-2 text-neutral-900"
          >
            <X size={20} aria-hidden="true" />
          </button>
          {lightbox.images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(event) => {
                  event.stopPropagation();
                  stepLightbox(-1);
                }}
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-neutral-900"
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(event) => {
                  event.stopPropagation();
                  stepLightbox(1);
                }}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-neutral-900"
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </>
          )}
          <img
            src={lightbox.images[lightbox.index]}
            alt="Listing media"
            className="max-h-[90vh] max-w-[90vw] object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}

      {contactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="contact-title">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 id="contact-title" className="font-serif text-2xl font-semibold text-neutral-900">
              Message the agent
            </h2>
            <textarea
              value={contactBody}
              onChange={(event) => setContactBody(event.target.value)}
              maxLength={5000}
              placeholder="Write your message…"
              rows={4}
              className="mt-4 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 focus-within:ring-2 focus-within:ring-neutral-900">
              <Paperclip size={16} aria-hidden="true" />
              Attach files
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => setContactFiles(Array.from(event.target.files || []).slice(0, 3))}
                className="sr-only"
              />
            </label>
            {contactFiles.length > 0 && (
              <p className="mt-1 text-[11px] text-neutral-500">
                {contactFiles.length} file(s) selected
              </p>
            )}
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitContact}
                disabled={contactSending || !contactBody.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {contactSending ? 'Sending…' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      )}
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="listing"
        targetId={listing?.id}
        onReported={() => setReported(true)}
      />
      {scheduleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="schedule-title">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 id="schedule-title" className="font-serif text-2xl font-semibold text-neutral-900">Schedule viewing</h2>
            <select value={selectedSlot} onChange={(e) => setSelectedSlot(e.target.value)} className="mt-4 w-full rounded border px-2 py-1 text-sm">
              <option value="">Select a slot</option>
              {slots.map((s) => <option key={s} value={s}>{new Date(s).toLocaleString()}</option>)}
            </select>
            <div className="mt-3 flex gap-4 text-sm">
              <label><input type="radio" checked={viewMode === 'in_person'} onChange={() => setViewMode('in_person')} /> In person</label>
              <label><input type="radio" checked={viewMode === 'virtual'} onChange={() => setViewMode('virtual')} /> Virtual</label>
            </div>
            <textarea value={viewNote} onChange={(e) => setViewNote(e.target.value)} placeholder="Note (optional)" className="mt-3 w-full rounded border px-2 py-1 text-sm" />
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => setScheduleOpen(false)} className="h-10 rounded-full border border-neutral-300 px-5 text-sm">Cancel</button>
              <button onClick={submitSchedule} disabled={scheduling || !selectedSlot} className="h-10 rounded-full bg-sky-600 px-5 text-sm text-white disabled:opacity-50">{scheduling ? 'Requesting…' : 'Request'}</button>
            </div>
          </div>
        </div>
      )}
      {offerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="offer-title">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 id="offer-title" className="font-serif text-2xl font-semibold text-neutral-900">
              Make an offer
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              Asking price:{' '}
              {formatListingPrice(listing.price, {
                mode: listing.listingMode,
                rentPeriod: listing.rentPeriod,
                fromCurrency: listing.currency || 'USD',
                toCurrency: displayCurrency,
              })}
              {listing.currency && listing.currency !== displayCurrency && (
                <span className="ml-1 text-xs text-neutral-500">
                  (in {listing.currency})
                </span>
              )}
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium text-neutral-700" htmlFor="offer-amount">
                  Offer amount ({listing.currency || 'USD'})
                </label>
                {displayCurrency && displayCurrency !== (listing.currency || 'USD') && (
                  <p className="mt-1 text-xs text-neutral-500">
                    Display currency: {displayCurrency}
                  </p>
                )}
                <input
                  id="offer-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={offerAmount}
                  onChange={(event) => setOfferAmount(event.target.value)}
                  className="mt-2 h-10 w-full rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-neutral-700" htmlFor="offer-conditions">
                  Conditions (optional)
                </label>
                <textarea
                  id="offer-conditions"
                  value={offerConditions}
                  onChange={(event) => setOfferConditions(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="mt-2 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-neutral-700" htmlFor="offer-validity">
                  Valid until
                </label>
                <input
                  id="offer-validity"
                  type="datetime-local"
                  min={offerMinValidity}
                  value={offerValidity}
                  onChange={(event) => setOfferValidity(event.target.value)}
                  className="mt-2 h-10 w-full rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setOfferOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitOffer}
                disabled={offerSubmitting}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {offerSubmitting ? 'Submitting…' : 'Submit offer'}
              </button>
            </div>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}
