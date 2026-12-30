import { Link } from 'react-router';
import { ArrowUpRight, MapPin } from 'lucide-react';

const locations = [
  'Mumbai',
  'Bangalore',
  'Delhi NCR',
  'Pune',
  'Hyderabad',
  'Chennai',
];

export default function PopularLocations() {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
            Popular locations
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
            Explore by city
          </h2>
          <p className="mt-2 text-sm text-neutral-500">
            Start your search in the cities buyers love most.
          </p>
        </div>
        <Link
          to="/search"
          className="text-sm font-medium text-sky-600 underline-offset-4 hover:text-sky-700 hover:underline"
        >
          View all listings
        </Link>
      </div>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {locations.map((location) => (
          <li key={location}>
            <Link
              to={`/search?q=${encodeURIComponent(location)}`}
              className="group flex items-center justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-sky-200 hover:shadow-[0_20px_40px_-24px_rgb(2_132_199/0.45)] sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                  <MapPin size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-serif text-lg font-semibold text-neutral-900">
                    {location}
                  </span>
                  <span className="block text-xs text-neutral-500">
                    Properties for sale and rent
                  </span>
                </span>
              </div>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-stone-200 text-neutral-500 transition-colors group-hover:border-sky-600 group-hover:bg-sky-600 group-hover:text-white">
                <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
