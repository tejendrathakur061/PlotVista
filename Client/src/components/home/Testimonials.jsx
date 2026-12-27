import { Star } from 'lucide-react';

const testimonials = [
  {
    name: 'Ananya Sharma',
    role: 'Home buyer, Mumbai',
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

export default function Testimonials() {
  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20 lg:px-10">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">Testimonials</p>
        <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
          Loved by buyers and sellers
        </h2>
        <p className="mt-2 text-sm text-neutral-500">
          Real stories from people who found their next home with PlotVista.
        </p>
      </div>

      <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {testimonials.map((item) => (
          <li
            key={item.name}
            className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm"
          >
            <div className="flex items-center gap-1" aria-label={`${item.rating} out of 5 stars`}>
              {Array.from({ length: 5 }).map((_, index) => (
                <Star
                  key={index}
                  size={16}
                  className={index < item.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}
                />
              ))}
            </div>
            <p className="mt-4 text-sm leading-6 text-neutral-700">“{item.quote}”</p>
            <div className="mt-6">
              <p className="text-sm font-medium text-neutral-900">{item.name}</p>
              <p className="text-xs text-neutral-500">{item.role}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}