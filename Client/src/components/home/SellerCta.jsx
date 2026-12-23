import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

export default function SellerCta() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-10 lg:px-10">
      <div className="rounded-3xl bg-stone-100 px-8 py-12 text-center text-neutral-900 md:px-16">
        <h2 className="font-serif text-3xl font-semibold">Ready to sell your property?</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-neutral-600">
          List in minutes, reach thousands of buyers, and manage inquiries in one place.
        </p>
        <Link
          to="/listings/new"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-sky-600 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-sky-700"
        >
          List your property <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}