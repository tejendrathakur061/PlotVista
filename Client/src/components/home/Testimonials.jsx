import { useEffect, useState } from 'react';
import { Quote, Star } from 'lucide-react';
import api from '@/lib/api';

const fallbackTestimonials = [
  {
    name: 'Ananya Sharma',
    role: 'Property buyer, Mumbai',
    rating: 5,
    quote:
      'PlotVista made finding our dream apartment effortless. The filters were precise and the agent responses were instant.',
  },
  {
    name: 'Rahul Mehta',
    role: 'Seller, Bangalore',
    rating: 5,
    quote:
      'Listing my property took minutes. I had three serious inquiries within the first week. Highly recommended.',
  },
  {
    name: 'Priya Nair',
    role: 'Investor, Delhi NCR',
    rating: 4,
    quote:
      'The comparison tool and saved searches saved me hours. A clean, trustworthy platform for real estate.',
  },
];

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function toTestimonial(review) {
  const name = review.reviewerId?.name?.trim();
  const quote = review.body?.trim();
  if (!name || !quote) return null;
  const advisorName = review.agentId?.name?.trim();
  return {
    name,
    role: advisorName ? `Review for ${advisorName}` : 'PlotVista user',
    rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
    quote,
  };
}

export default function Testimonials() {
  const [testimonials, setTestimonials] = useState(fallbackTestimonials);

  useEffect(() => {
    let active = true;
    api
      .get('/reviews')
      .then(({ data }) => {
        if (!active) return;
        const real = (data.reviews || [])
          .filter((review) => (Number(review.rating) || 0) >= 4)
          .map(toTestimonial)
          .filter(Boolean)
          .slice(0, 3);
        if (real.length > 0) setTestimonials(real);
      })
      .catch(() => {
        // Keep the built-in testimonials if reviews cannot load.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="border-t border-stone-200 bg-stone-50">
      <div className="mx-auto w-full max-w-[1440px] px-6 py-14 sm:px-8 lg:px-12">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">Testimonials</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
            Loved by buyers and sellers
          </h2>
          <p className="mt-2 text-sm text-neutral-500">
            Real stories from people who found their next property with PlotVista.
          </p>
        </div>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((item) => (
            <li
              key={`${item.name}-${item.quote.slice(0, 24)}`}
              className="relative flex flex-col rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-7"
            >
              <Quote
                size={28}
                aria-hidden="true"
                className="absolute right-6 top-6 text-sky-100"
              />
              <div className="flex items-center gap-1" aria-label={`${item.rating} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    size={15}
                    className={index < item.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}
                  />
                ))}
              </div>
              <p className="mt-4 text-sm leading-6 text-neutral-700">“{item.quote}”</p>
              <div className="mt-auto flex items-center gap-3 pt-6">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-50 text-xs font-semibold text-sky-700">
                  {initials(item.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">{item.name}</p>
                  <p className="truncate text-xs text-neutral-500">{item.role}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
