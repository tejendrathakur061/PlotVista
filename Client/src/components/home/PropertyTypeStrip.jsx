import { Link } from 'react-router';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Home,
  Hotel,
  LandPlot,
  Store,
  Warehouse,
} from 'lucide-react';
import { PROPERTY_TYPE_OPTIONS, prettify } from '@/lib/searchParams';

const TYPE_ICONS = {
  apartment: Building2,
  villa: Home,
  house: Hotel,
  penthouse: Warehouse,
  plot: LandPlot,
  commercial: Store,
};

const TYPE_HINTS = {
  apartment: 'Flats and condos',
  villa: 'Private villas',
  house: 'Family houses',
  penthouse: 'Top-floor living',
  plot: 'Land and plots',
  commercial: 'Offices and shops',
};

export default function PropertyTypeStrip() {
  return (
    <section
      aria-label="Browse by property type"
      className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-14"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
            Browse by type
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
            Find the right kind of place
          </h2>
          <p className="mt-2 text-sm text-neutral-500">
            Jump straight to the properties that fit your plan.
          </p>
        </div>
        <Link
          to="/search"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-600 underline-offset-4 hover:text-sky-700 hover:underline"
        >
          See all listings
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {PROPERTY_TYPE_OPTIONS.map((type) => {
          const Icon = TYPE_ICONS[type] || Building2;
          return (
            <li key={type}>
              <Link
                to={`/search?type=${encodeURIComponent(type)}`}
                className="group relative flex h-full flex-col rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-sky-200 hover:shadow-[0_20px_40px_-24px_rgb(2_132_199/0.45)]"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                  <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="mt-4 block text-sm font-semibold text-neutral-900">
                  {prettify(type)}
                </span>
                <span className="mt-0.5 block text-xs text-neutral-500">
                  {TYPE_HINTS[type] || 'View listings'}
                </span>
                <ArrowUpRight
                  size={16}
                  aria-hidden="true"
                  className="absolute right-4 top-4 text-stone-300 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-600"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
