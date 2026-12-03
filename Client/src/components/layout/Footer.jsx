import { Link } from 'react-router';
import BrandLogo from '@/components/shared/BrandLogo';

const footerLinks = [
  { label: 'Featured homes', to: '/#featured-listings' },
  { label: 'Advisors', to: '/agents' },
];

export default function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-12">
        <div className="flex flex-col gap-8 border-b border-neutral-200 pb-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-sm space-y-3">
            <BrandLogo />
            <p className="max-w-xs text-sm leading-relaxed text-neutral-500">
              Discover thoughtfully selected homes for your next chapter.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-8 gap-y-3">
              {footerLinks.map((link) => (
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
          </nav>
        </div>

        <div className="pt-6">
          <p className="text-xs text-neutral-500">
            © {new Date().getFullYear()} PlotVista. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}