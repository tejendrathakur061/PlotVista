import { useState, useEffect } from 'react';
import { Search, MapPin } from 'lucide-react';
import heroImage from '@/assets/img 4.avif';
import AnnouncementBanner from '@/components/AnnouncementBanner';
import Footer from '@/components/layout/Footer';
import ListingResultCard from '@/components/search/ListingResultCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/components/AuthProvider';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';
import { useSiteContent } from '@/components/SiteContentProvider';
import Seo from '@/components/shared/Seo';
import SellerVerificationModal from '@/components/home/SellerVerificationModal';
import RecentlyViewedStrip from '@/components/home/RecentlyViewedStrip';
import Testimonials from '@/components/home/Testimonials';
import StatsBar from '@/components/home/StatsBar';
import HowItWorks from '@/components/home/HowItWorks';
import PopularLocations from '@/components/home/PopularLocations';
import SellerCta from '@/components/home/SellerCta';
import RecommendedForYouStrip from '@/components/home/RecommendedForYouStrip';
import PropertyTypeStrip from '@/components/home/PropertyTypeStrip';
import BuyerQuickActions from '@/components/home/BuyerQuickActions';
import PriceAlertCta from '@/components/home/PriceAlertCta';
import JournalPreview from '@/components/home/JournalPreview';
import EnquirySection from '@/components/home/EnquirySection';
import api from '@/lib/api';

export default function Home() {
  const [query, setQuery] = useState('');

  // The home page is public, so the user can be null.
  const { user } = useAuth();
  const recommendationsEnabled = useFeatureFlag('enable_recommendations');
  const { getContent } = useSiteContent();
  const seoTitle = getContent('home_meta_title', 'PropVista — Find your next home');
  const seoDescription = getContent(
    'home_meta_description',
    'Discover thoughtfully selected properties across India with PlotVista.',
  );

  useEffect(() => {
    document.title = getContent('meta_title_home', 'PlotVista | Curated Living');
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', getContent('meta_description_home', "Discover rare properties in the world's most desired locations."));
  }, [getContent]);
  const location = useLocation();
  const navigate = useNavigate();
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [featured, setFeatured] = useState({ status: 'loading', listings: [] });
  const sellerVerificationPromptId = location.state?.sellerVerificationPromptId;
  const isBuyer = user?.role === 'buyer';
  const isSeller = user?.role === 'seller';
  const isAdmin = user?.role === 'admin';

  // Featured = the highest-priced live listings, straight from search.
  // Also capture total from this search call.
  const [totalListings, setTotalListings] = useState(null);
  useEffect(() => {
    let active = true;

    api
      .get('/listings/search?sort=price_desc')
      .then(({ data }) => {
        if (!active) return;
        setFeatured({
          status: 'ready',
          listings: (data.results || []).slice(0, 3),
        });
        // total from search response
        setTotalListings(typeof data?.total === 'number' ? data.total : null);
      })
      .catch(() => {
        if (active) setFeatured({ status: 'error', listings: [] });
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user?.role !== 'seller' || !sellerVerificationPromptId) return;

    const storageKey = `seller-verification-prompt:${user.id}:${sellerVerificationPromptId}`;
    if (window.sessionStorage.getItem(storageKey)) return;

    let active = true;
    let promptTimer;

    api
      .get('/users/me/seller-verification')
      .then(({ data }) => {
        if (!active) return;
        if (data.submitted === false) {
          window.sessionStorage.setItem(storageKey, 'shown');
          promptTimer = window.setTimeout(() => {
            if (active) setShowVerifyModal(true);
          }, 20000);
        }
      })
      .catch(() => {
        // Do not block Home if the check fails.
      });
    return () => {
      active = false;
      window.clearTimeout(promptTimer);
    };
  }, [user?.id, user?.role, sellerVerificationPromptId]);

  const handleHeroSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/search?q=${encodeURIComponent(value)}` : '/search');
  };

  return (
    <div className="min-h-screen bg-white">
      <Seo title={seoTitle} description={seoDescription} />

      {/* HERO */}
      <section className="relative flex min-h-180 items-center justify-center overflow-hidden">
        <img
          src={heroImage}
          alt="Luxury home"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-b from-black/60 via-black/40 to-black/60" />

        <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 text-center">
          <p className="mb-4 text-xs uppercase tracking-[0.3em] text-white/70">
            {'CURATED LIVING'}
          </p>
                      <h1 className="font-serif text-4xl font-semibold leading-tight text-white sm:text-5xl md:text-6xl">
              {(() => {
                const headline = getContent('home_hero_headline', 'Find your next property.');
                const marker = 'defines you.';
                const idx = headline.indexOf(marker);
                if (idx === -1) return headline;
                const before = headline.slice(0, idx).trimEnd();
                return (
                  <>
                    {before}
                    {before ? <br /> : null}
                    <span className="italic">{marker}</span>
                  </>
                );
              })()}
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base text-white/80">
              {getContent('home_hero_subheadline', "Discover rare properties in the world's most desired locations.")}
            </p>

          {/* Search bar */}
                    <form
            onSubmit={handleHeroSearch}
            role="search"
            className="mx-auto mt-10 flex max-w-xl flex-col gap-2 rounded-2xl bg-white/95 p-2 shadow-2xl backdrop-blur sm:flex-row"
          >
            <div className="flex flex-1 items-center gap-2 px-4">
              <MapPin size={18} className="text-neutral-500" aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={'Search a title, address, or place'}
                placeholder={getContent('home_search_placeholder', 'Search a title, address, or place')}
                className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
              />
            </div>

            <Button
              type="submit"
              className="h-11 gap-2 rounded-xl bg-sky-600 px-6 hover:bg-sky-700"
            >
              <Search size={16} aria-hidden="true" />
              {'Search'}
            </Button>
          </form>
        </div>
      </section>


      <StatsBar total={totalListings} />

      {/* RECENTLY VIEWED (buyers only; hidden when the list is empty) */}
      {isBuyer && <RecentlyViewedStrip user={user} />}

      {/* FEATURED LISTINGS */}
      <section
        id="featured-listings"
        className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 scroll-mt-24 py-14"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
              {'TOP LISTINGS'}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
              {getContent('home_featured_title', 'The most exclusive properties')}
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              {getContent('home_featured_subtitle', 'Ranked by asking price, updated live from every active listing.')}
            </p>
          </div>
          <Link
            to="/search"
            className="text-sm font-medium text-neutral-700 underline-offset-4 hover:text-neutral-900 hover:underline"
          >
            {'Browse all listings'}
          </Link>
        </div>

        {featured.status === 'loading' ? (
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((placeholder) => (
              <div
                key={placeholder}
                className="overflow-hidden rounded-2xl border border-neutral-200"
              >
                <div className="aspect-4/3 animate-pulse bg-neutral-100" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-24 animate-pulse rounded bg-neutral-100" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-100" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100" />
                </div>
              </div>
            ))}
          </div>
        ) : featured.status === 'error' ? (
          <p className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-10 text-center text-sm text-neutral-500">
            Featured listings are unavailable right now.{' '}
            <Link to="/search" className="font-medium text-neutral-900 underline">
              Browse every listing
            </Link>
            .
          </p>
        ) : featured.listings.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-10 text-center text-sm text-neutral-500">
            {'No live listings yet. New properties appear here as soon as an agent publishes them.'}
          </p>
        ) : (
          <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {featured.listings.map((listing) => (
              <ListingResultCard key={listing.id} listing={listing} />
            ))}
          </ul>
        )}
      </section>

      <PropertyTypeStrip />

      <PopularLocations />

      {/* RECOMMENDED FOR YOU (logged-in buyers only; hidden when empty) */}
      {recommendationsEnabled && <RecommendedForYouStrip user={user} />}

      <BuyerQuickActions user={user} />

      <HowItWorks />

      {/* Role-based next step: buyers and guests get price alerts, sellers get the seller card, admins get neither */}
      {isSeller && <SellerCta />}
      {!isSeller && !isAdmin && <PriceAlertCta />}

      <JournalPreview />

      <Testimonials />

      {/* Enquiry form is for visitors and buyers; sellers and admins do not need it */}
      {!isSeller && !isAdmin && <EnquirySection />}

      <SellerVerificationModal
        open={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
      />
      <Footer />
    </div>
  );
}
