import { Link } from 'react-router';
import { ArrowRight, BookOpen } from 'lucide-react';
import { JOURNAL_ARTICLES } from '@/lib/journalArticles';

export default function JournalPreview() {
  const articles = JOURNAL_ARTICLES.slice(0, 3);

  return (
    <section
      aria-label="From the journal"
      className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-14"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
            <BookOpen size={14} aria-hidden="true" />
            Journal
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
            Stories and advice for your next move
          </h2>
          <p className="mt-2 text-sm text-neutral-500">
            Short guides to help you buy, sell, and move with confidence.
          </p>
        </div>
        <Link
          to="/journal"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-600 underline-offset-4 hover:text-sky-700 hover:underline"
        >
          Read all guides
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <li key={article.title}>
            <Link
              to="/journal"
              className="group flex h-full flex-col rounded-3xl border border-stone-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-sky-200 hover:shadow-[0_20px_40px_-24px_rgb(2_132_199/0.45)] sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex w-fit items-center rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-700">
                  {article.category}
                </span>
                <span className="text-xs text-neutral-400">{article.date}</span>
              </div>
              <h3 className="mt-5 font-serif text-xl font-semibold leading-snug text-neutral-900">
                {article.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-neutral-500">
                {article.excerpt}
              </p>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-medium text-sky-600">
                Read guide
                <ArrowRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
