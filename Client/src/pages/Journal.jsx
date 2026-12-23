import { Link } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';

const articles = [
  {
    title: 'How to choose the right neighborhood',
    excerpt: 'A practical guide to weighing commute, schools, and daily life before you buy.',
    date: 'Dec 12, 2026',
    category: 'Buying',
  },
  {
    title: 'Preparing your home for a faster sale',
    excerpt: 'Small fixes and staging tips that help your listing stand out.',
    date: 'Dec 5, 2026',
    category: 'Selling',
  },
  {
    title: 'Understanding property valuations',
    excerpt: 'What goes into a fair market price and how to read a valuation report.',
    date: 'Nov 28, 2026',
    category: 'Finance',
  },
  {
    title: 'Renting vs buying: a clear comparison',
    excerpt: 'Break down costs, flexibility, and long-term value for your situation.',
    date: 'Nov 20, 2026',
    category: 'Advice',
  },
];

export default function Journal() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
        <BackButton to="/" label="Back to home" className="mb-6" />
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Journal</p>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
            Stories and advice for your next move.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-neutral-500">
            Insights from our advisors on buying, selling, and living well.
          </p>
        </div>
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <li key={article.title} className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
              <p className="text-xs font-medium uppercase tracking-wide text-sky-600">{article.category}</p>
              <h2 className="mt-2 font-serif text-xl font-semibold text-neutral-900">{article.title}</h2>
              <p className="mt-2 text-sm leading-6 text-neutral-500">{article.excerpt}</p>
              <p className="mt-4 text-xs text-neutral-400">{article.date}</p>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}