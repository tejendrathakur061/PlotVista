import { Link } from 'react-router';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Handshake,
  Heart,
  Home,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';
import heroImg from '@/assets/img 2.avif';

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Trust first',
    text: 'Listings are reviewed before they go live. Advisors are verified, and every report is read by a real person.',
  },
  {
    icon: Sparkles,
    title: 'Clear and simple',
    text: 'Search, filters, messages, offers, and deals all sit in one place. No clutter, no surprises.',
  },
  {
    icon: Heart,
    title: 'People over paperwork',
    text: 'We build tools that help you focus on the property, not the forms. Real conversations with real advisors.',
  },
  {
    icon: Zap,
    title: 'Fast and fair',
    text: 'Quick replies, instant alerts, and prices in the local currency. No hidden fees.',
  },
];

const STEPS = [
  {
    icon: Home,
    title: 'Search and save',
    text: 'Browse properties by city, type, price, and features. Save the ones you like and compare them side by side.',
  },
  {
    icon: Handshake,
    title: 'Talk to an advisor',
    text: 'Message an advisor, request a visit, and send an offer when you are ready.',
  },
  {
    icon: BadgeCheck,
    title: 'Close with confidence',
    text: 'Track the deal, upload documents, and confirm completion in one shared workspace.',
  },
];

export default function About() {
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
                  <Building2 size={13} aria-hidden="true" className="text-sky-600" />
                  Company
                </p>
                <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
                  A simpler way to buy, sell, and rent property.
                </h1>
                <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                  PlotVista brings buyers, sellers, and verified advisors together
                  in one place. Search, message, offer, and close, all from one
                  account.
                </p>
              </div>
            </div>
          </header>

          <section className="mt-8 grid items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Our mission
              </h2>
              <p className="mt-3 text-sm leading-7 text-neutral-600 sm:text-base">
                Buying, selling, or renting a property is one of the biggest decisions people
                make. We believe it should be clear, honest, and human. PlotVista
                gives you verified listings, straight answers, and real advisors, so
                you can decide with confidence.
              </p>
              <p className="mt-3 text-sm leading-7 text-neutral-600 sm:text-base">
                We are a marketplace, not a middleman. We do not take part in your
                transaction. We only help buyers and sellers meet, talk, and
                close in a safe and open way.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/search"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
                >
                  Browse listings
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link
                  to="/agents"
                  className="inline-flex h-11 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                >
                  Meet advisors
                </Link>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-sky-50 shadow-sm">
              <img
                src={heroImg}
                alt="A bright, modern property"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-900/30 to-transparent"
              />
            </div>
          </section>

          <section className="mt-12">
            <div className="flex items-center gap-4">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                What we stand for
              </h2>
              <span aria-hidden="true" className="h-px flex-1 bg-neutral-200" />
            </div>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {VALUES.map((value) => {
                const Icon = value.icon;
                return (
                  <li
                    key={value.title}
                    className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-serif text-lg font-semibold text-neutral-900">
                      {value.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-neutral-500">
                      {value.text}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mt-12">
            <div className="flex items-center gap-4">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                How it works
              </h2>
              <span aria-hidden="true" className="h-px flex-1 bg-neutral-200" />
            </div>
            <ol className="mt-6 grid gap-5 md:grid-cols-3">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.title}
                    className="relative rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm"
                  >
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="absolute right-6 top-6 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-400">
                      Step {index + 1}
                    </span>
                    <h3 className="mt-4 font-serif text-lg font-semibold text-neutral-900">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-neutral-500">
                      {step.text}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <Users size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Built for buyers and sellers
                </h2>
                <p className="mt-1.5 max-w-lg text-sm leading-6 text-neutral-500">
                  Whether you want to find your next property or list one, we
                  have a clear path for you.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/search"
                className="inline-flex h-11 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Start searching
              </Link>
              <Link
                to="/contact"
                className="inline-flex h-11 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                Get in touch
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
