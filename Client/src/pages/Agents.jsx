import { Link } from 'react-router';
import { Star, MapPin } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';

const advisors = [
  {
    name: 'Anika Rao',
    location: 'Mumbai',
    specialty: 'Luxury apartments',
    rating: 4.9,
    reviews: 128,
    image: 'https://i.pravatar.cc/160?img=32',
  },
  {
    name: 'Daniel Lee',
    location: 'Bangalore',
    specialty: 'Villas & family homes',
    rating: 4.8,
    reviews: 96,
    image: 'https://i.pravatar.cc/160?img=12',
  },
  {
    name: 'Priya Nair',
    location: 'Delhi NCR',
    specialty: 'Investment properties',
    rating: 4.7,
    reviews: 74,
    image: 'https://i.pravatar.cc/160?img=47',
  },
  {
    name: 'Marcus Silva',
    location: 'Austin',
    specialty: 'First-time buyers',
    rating: 4.9,
    reviews: 112,
    image: 'https://i.pravatar.cc/160?img=15',
  },
];

export default function Agents() {
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
        <BackButton to="/" label="Back to home" className="mb-6" />
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Advisors</p>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
            Meet the advisors behind PlotVista.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-neutral-500">
            Trusted local experts who know their markets inside out.
          </p>
        </div>
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {advisors.map((advisor) => (
            <li key={advisor.name} className="rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm transition-shadow hover:shadow-md">
              <img
                src={advisor.image}
                alt={advisor.name}
                className="mx-auto h-20 w-20 rounded-full object-cover"
              />
              <h2 className="mt-4 font-serif text-lg font-semibold text-neutral-900">{advisor.name}</h2>
              <p className="mt-1 flex items-center justify-center gap-1 text-sm text-neutral-500">
                <MapPin size={14} aria-hidden="true" /> {advisor.location}
              </p>
              <p className="mt-1 text-xs text-neutral-500">{advisor.specialty}</p>
              <div className="mt-3 flex items-center justify-center gap-1 text-sm">
                <Star size={14} className="fill-amber-400 text-amber-400" aria-hidden="true" />
                <span className="font-medium text-neutral-900">{advisor.rating}</span>
                <span className="text-neutral-500">({advisor.reviews})</span>
              </div>
              <Link
                to="/search"
                className="mt-4 inline-flex h-9 items-center rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                View listings
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}