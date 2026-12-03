import { useState, useEffect } from 'react';
import { Search, MapPin } from 'lucide-react';
import heroImage from '@/assets/img 4.avif';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import PropertyCard from '@/components/shared/PropertyCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { properties } from '@/data/properties';
import { useLocation, useOutletContext } from 'react-router';
import SellerVerificationModal from '@/components/home/SellerVerificationModal';
import api from '@/lib/api';

export default function Home() {
  const [query, setQuery] = useState('');

  const { user } = useOutletContext();
  const location = useLocation();
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const sellerVerificationPromptId = location.state?.sellerVerificationPromptId;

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

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* HERO */}
      <section className="relative flex min-h-180 items-center justify-center overflow-hidden">
        <img
          src={heroImage}
          alt="Luxury home"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-b from-black/60 via-black/40 to-black/60" />

        <div className="relative z-10 mx-auto max-w-3xl px-6 text-center">
          <p className="mb-4 text-xs uppercase tracking-[0.3em] text-white/70">
            Curated Living
          </p>
          <h1 className="font-serif text-5xl font-semibold leading-tight text-white md:text-6xl">
            Find a home that
            <br />
            <span className="italic">defines you.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base text-white/80">
            Discover rare properties in the world's most desired locations.
          </p>

          {/* Search bar */}
          <div className="mx-auto mt-10 flex max-w-xl flex-col gap-2 rounded-2xl bg-white/95 p-2 shadow-2xl backdrop-blur sm:flex-row">
            <div className="flex flex-1 items-center gap-2 px-4">
              <MapPin size={18} className="text-neutral-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="City, neighborhood, or ZIP"
                className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
              />
            </div>
            <Button className="h-11 gap-2 rounded-xl bg-neutral-900 px-6 hover:bg-neutral-800">
              <Search size={16} />
              Search
            </Button>
          </div>
        </div>
      </section>

      {/* FEATURED LISTINGS */}
      <section
        id="featured-listings"
        className="mx-auto max-w-7xl scroll-mt-24 px-6 py-20 lg:px-10"
      >
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
              Featured Listings
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
              Handpicked for you
            </h2>
          </div>
        </div>

        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>
      <SellerVerificationModal
        open={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
      />
      <Footer />
    </div>
  );
}
