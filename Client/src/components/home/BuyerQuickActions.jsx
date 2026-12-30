import { Link } from 'react-router';
import {
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  FileText,
  Handshake,
  Heart,
  Star,
} from 'lucide-react';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';

export default function BuyerQuickActions({ user }) {
  const offersEnabled = useFeatureFlag('enable_offers');
  const dealsEnabled = useFeatureFlag('enable_deal_completion');
  const savedSearchesEnabled = useFeatureFlag('enable_saved_searches');

  if (!user || user.role !== 'buyer') return null;

  const actions = [
    { label: 'Saved listings', description: 'Properties you saved', to: '/saved', icon: Heart },
    savedSearchesEnabled && {
      label: 'Saved searches',
      description: 'Get alerts for new matches',
      to: '/saved-searches',
      icon: Bookmark,
    },
    offersEnabled && {
      label: 'My offers',
      description: 'Track offers you sent',
      to: '/offers',
      icon: FileText,
    },
    dealsEnabled && {
      label: 'My deals',
      description: 'Follow deals in progress',
      to: '/deals',
      icon: Handshake,
    },
    { label: 'Appointments', description: 'Viewings and visits', to: '/appointments', icon: CalendarDays },
    { label: 'My reviews', description: 'Reviews you wrote', to: '/my-reviews', icon: Star },
  ].filter(Boolean);

  return (
    <section
      aria-label="Your quick actions"
      className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-10"
    >
      <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
          Your activity
        </p>
        <h2 className="mt-2 font-serif text-2xl font-semibold text-neutral-900 sm:text-3xl">
          Welcome back, {user.name?.split(' ')[0] || 'there'}
        </h2>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <li key={action.to}>
                <Link
                  to={action.to}
                  className="group flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-[0_14px_30px_-18px_rgb(2_132_199/0.4)]"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-neutral-900">
                      {action.label}
                    </span>
                    <span className="block truncate text-xs text-neutral-500">
                      {action.description}
                    </span>
                  </span>
                  <ArrowUpRight
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-neutral-300 transition-colors group-hover:text-neutral-900"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
