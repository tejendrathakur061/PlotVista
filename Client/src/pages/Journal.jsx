import { Link } from 'react-router';
import {
  BookOpen,
  Calculator,
  CalendarDays,
  Home,
  Lightbulb,
  Tag,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';
import { JOURNAL_ARTICLES } from '@/lib/journalArticles';

const CATEGORY_ICONS = {
  Buying: Home,
  Selling: Tag,
  Finance: Calculator,
  Advice: Lightbulb,
};

const articles = JOURNAL_ARTICLES;

function CategoryBadge({ category }) {
  const Icon = CATEGORY_ICONS[category] || BookOpen;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-700">
      <Icon size={13} aria-hidden="true" />
      {category}
    </span>
  );
}

export default function Journal() {
  const [featured, ...moreArticles] = articles;
  const FeaturedIcon = CATEGORY_ICONS[featured.category] || BookOpen;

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
                <BookOpen size={13} aria-hidden="true" className="text-sky-600" />
                Journal
              </p>
              <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
                Stories and advice for your next move.
              </h1>
              <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                Insights from our advisors on buying, selling, and living well.
              </p>
            </div>
            <p className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-medium text-neutral-600">
              {articles.length} guides
            </p>
          </div>
        </header>

        <section className="mt-8">
          <article className="grid overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm md:grid-cols-[0.9fr_1.1fr]">
            <div className="relative flex min-h-52 items-center justify-center overflow-hidden bg-gradient-to-br from-sky-50 via-white to-sky-100/60 p-8">
              <div
                aria-hidden="true"
                className="absolute -left-10 -top-10 size-40 rounded-full border border-sky-200/60"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-14 -right-8 size-48 rounded-full border border-sky-200/60"
              />
              <div className="relative flex size-24 items-center justify-center rounded-3xl bg-white text-sky-600 shadow-sm ring-1 ring-sky-100">
                <FeaturedIcon size={40} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-600 ring-1 ring-neutral-200">
                Featured guide
              </span>
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-8">
              <CategoryBadge category={featured.category} />
              <h2 className="mt-4 font-serif text-2xl font-semibold leading-snug text-neutral-900 sm:text-3xl">
                {featured.title}
              </h2>
              <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                {featured.excerpt}
              </p>
              <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-neutral-400">
                <CalendarDays size={13} aria-hidden="true" />
                {featured.date}
              </p>
            </div>
          </article>
        </section>

        <section className="mt-12">
          <div className="flex items-center gap-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">
              More guides
            </h2>
            <span aria-hidden="true" className="h-px flex-1 bg-neutral-200" />
          </div>

          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {moreArticles.map((article) => {
              const Icon = CATEGORY_ICONS[article.category] || BookOpen;
              return (
                <li
                  key={article.title}
                  className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <CategoryBadge category={article.category} />
                  </div>
                  <h3 className="mt-5 font-serif text-xl font-semibold leading-snug text-neutral-900">
                    {article.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-neutral-500">
                    {article.excerpt}
                  </p>
                  <p className="mt-auto flex items-center gap-1.5 pt-5 text-xs text-neutral-400">
                    <CalendarDays size={13} aria-hidden="true" />
                    {article.date}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Ready to put the advice to use?
            </h2>
            <p className="mt-1.5 text-sm text-neutral-500">
              Browse verified listings and talk to local advisors.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/search"
              className="inline-flex h-11 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
            >
              Browse listings
            </Link>
            <Link
              to="/agents"
              className="inline-flex h-11 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
            >
              Meet advisors
            </Link>
          </div>
        </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
