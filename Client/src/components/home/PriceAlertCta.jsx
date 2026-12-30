import { Link } from 'react-router';
import { ArrowRight, BellRing } from 'lucide-react';

export default function PriceAlertCta() {
  return (
    <section
      aria-label="Price alerts"
      className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-10"
    >
      <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl border border-sky-100 bg-linear-to-br from-sky-50 via-white to-white p-6 sm:p-10 lg:flex-row lg:items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-sky-100 blur-3xl"
        />
        <div className="relative flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-sky-600 shadow-sm ring-1 ring-sky-100">
            <BellRing size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <span className="inline-flex items-center rounded-full bg-sky-100/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-700">
              Price alerts
            </span>
            <h2 className="mt-3 font-serif text-2xl font-semibold text-neutral-900 sm:text-3xl">
              Never miss a price drop
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-600">
              Save your search once and get an email when a matching property is
              listed or its price changes. You can choose which emails you get in
              your notification preferences.
            </p>
          </div>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <Link
            to="/search"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
          >
            Create a saved search
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link
            to="/notification-preferences"
            className="inline-flex h-11 items-center rounded-full border border-sky-200 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-sky-50"
          >
            Email settings
          </Link>
        </div>
      </div>
    </section>
  );
}
