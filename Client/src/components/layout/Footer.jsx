import { Link } from 'react-router';
import { Globe } from 'lucide-react';
import BrandLogo from '@/components/shared/BrandLogo';
import { useSiteContent } from '@/components/SiteContentProvider';
import { useAuth } from '@/components/AuthProvider';

const columnLinks = (user) => {
  const isBuyerSide = !user || user.role === 'buyer' || user.role === 'admin';
  const exploreLinks = [
    { label: 'Search', to: '/search' },
    { label: 'Featured properties', to: '/#featured-listings' },
  ];
  if (isBuyerSide) exploreLinks.push({ label: 'Saved listings', to: '/saved' });
  exploreLinks.push({ label: 'Compare', to: '/compare' });

  const supportLinks = [
    { label: 'Help center', to: '/help' },
    { label: 'FAQ', to: '/faq' },
  ];
  if (user) supportLinks.push({ label: 'Notification preferences', to: '/notification-preferences' });

  return [
    { title: 'Explore', links: exploreLinks },
    {
      title: 'Company',
      links: [
        { label: 'Advisors', to: '/agents' },
        { label: 'About us', to: '/about' },
        { label: 'Contact', to: '/contact' },
      ],
    },
    { title: 'Support', links: supportLinks },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy policy', to: '/privacy' },
        { label: 'Terms of service', to: '/terms' },
        { label: 'Cookie policy', to: '/cookies' },
      ],
    },
  ];
};

export default function Footer() {
  const { getContent } = useSiteContent();
  const { user } = useAuth();
  const copyright = getContent('footer_copyright', '© {year} PlotVista. All rights reserved.').replace('{year}', String(new Date().getFullYear()));
  const columns = columnLinks(user);

  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
        <div className="grid gap-10 border-b border-neutral-200 pb-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Brand block */}
          <div className="max-w-sm space-y-3 lg:col-span-1">
            <BrandLogo />
            <p className="max-w-xs text-sm leading-relaxed text-neutral-500">
              {getContent('footer_tagline', 'Discover thoughtfully selected properties for your next chapter.')}
            </p>
          </div>

          {/* Link columns */}
          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-sm text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-neutral-500">{copyright}</p>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-white px-3 py-1.5 text-xs text-neutral-600 ring-1 ring-neutral-200 sm:self-auto">
            <Globe size={13} aria-hidden="true" className="text-sky-600" />
            Each listing shows its price in the local currency.
          </span>
        </div>
      </div>
    </footer>
  );
}