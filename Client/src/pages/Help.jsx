import { Link } from 'react-router';
import {
  BookOpen,
  HelpCircle,
  Home,
  LifeBuoy,
  Mail,
  Search,
  Users,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';

const QUICK_LINKS = [
  {
    icon: HelpCircle,
    title: 'FAQ',
    text: 'Answers to the questions we hear most often.',
    to: '/faq',
  },
  {
    icon: Mail,
    title: 'Contact support',
    text: 'Send us a message and we will reply.',
    to: '/contact',
  },
  {
    icon: BookOpen,
    title: 'Journal',
    text: 'Guides on buying, selling, and finance.',
    to: '/journal',
  },
  {
    icon: Search,
    title: 'Search listings',
    text: 'Browse properties by city, type, and price.',
    to: '/search',
  },
  {
    icon: Users,
    title: 'Meet advisors',
    text: 'Find a verified advisor near you.',
    to: '/agents',
  },
  {
    icon: Home,
    title: 'Home',
    text: 'Back to the PlotVista home page.',
    to: '/',
  },
];

export default function Help() {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-20 pt-28 sm:px-8 lg:px-12"
      >
        <div className="mx-auto w-full max-w-[1200px]">
          <BackButton to="/" label="Back to home" className="mb-6" />

          <header className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-sky-100/70 blur-3xl"
            />
            <div className="relative flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-600">
                  <LifeBuoy size={13} aria-hidden="true" className="text-sky-600" />
                  Support
                </p>
                <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
                  Help center
                </h1>
                <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                  Quick links to the places you need most on PlotVista.
                </p>
              </div>
            </div>
          </header>

          <section className="mt-8">
            <div className="flex items-center gap-4">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Quick links
              </h2>
              <span aria-hidden="true" className="h-px flex-1 bg-neutral-200" />
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {QUICK_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <li key={link.title}>
                    <Link
                      to={link.to}
                      className="flex h-full items-start gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-serif text-lg font-semibold text-neutral-900">
                          {link.title}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-neutral-500">
                          {link.text}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <LifeBuoy size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Still need help?
                </h2>
                <p className="mt-1.5 max-w-lg text-sm leading-6 text-neutral-500">
                  Send us your question. Our team will reply as soon as we can.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex h-11 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Contact support
              </Link>
              <Link
                to="/faq"
                className="inline-flex h-11 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                Read the FAQ
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
