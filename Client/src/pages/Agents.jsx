import { Link } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

export default function Agents() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-32 text-center lg:px-10">
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
          Advisors
        </p>
        <h1 className="mt-3 font-serif text-4xl font-semibold text-neutral-900">
          Meet the advisors behind PlotVista.
        </h1>
        <p className="mt-4 text-sm text-neutral-500">
          Profiles for our trusted advisors will be published soon.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex h-11 items-center rounded-full border border-neutral-300 px-6 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
        >
          Back to home
        </Link>
      </main>
      <Footer />
    </div>
  );
}
