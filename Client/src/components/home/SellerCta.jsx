import { Link } from 'react-router';
import { ArrowRight, BadgeCheck, Clock3, ShieldCheck } from 'lucide-react';

const points = [
  { icon: Clock3, label: 'List in about 5 minutes' },
  { icon: ShieldCheck, label: 'Verified buyer requests' },
  { icon: BadgeCheck, label: 'Track offers in one place' },
];

export default function SellerCta() {
  return (
    <section className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-10">
      <div className="relative overflow-hidden rounded-3xl bg-neutral-900 px-6 py-10 text-white sm:px-10 md:px-14 md:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-sky-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 size-72 rounded-full bg-sky-500/10 blur-3xl"
        />
        <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-200">
              For sellers
            </span>
            <h2 className="mt-4 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
              Ready to sell your property?
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/70">
              List in minutes, reach thousands of buyers, and manage inquiries in one place.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/70">
              {points.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-1.5">
                  <Icon size={14} aria-hidden="true" className="text-sky-300" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
          <Link
            to="/listings/new"
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-sky-500 px-6 text-sm font-medium text-white transition-colors hover:bg-sky-400"
          >
            List your property <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
