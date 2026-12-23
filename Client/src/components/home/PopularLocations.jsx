import { Link } from 'react-router';
import { MapPin } from 'lucide-react';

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
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">Popular locations</p>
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
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {locations.map((location) => (
          <li key={location}>
            <Link
              to={`/search?q=${encodeURIComponent(location)}`}
              className="group flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <MapPin size={18} aria-hidden="true" />
                </div>
                <p className="font-serif text-lg font-semibold text-neutral-900">{location}</p>
              </div>
              <span className="text-sm font-medium text-sky-600 transition-transform group-hover:translate-x-1">
                Browse
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}