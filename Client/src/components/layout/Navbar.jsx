import { useEffect, useRef, useState } from 'react';
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router';
import {
  Bookmark,
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Minus,
  Plus,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/shared/BrandLogo';
import NotificationBell from '@/components/layout/NotificationBell';
import { useAuth } from '@/components/AuthProvider';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';
import { useCurrency } from '@/components/CurrencyProvider';
import { useMessageStream } from '@/hooks/useMessageStream';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

const NAV_LINKS = [
  { label: 'Explore', to: '/search' },
  { label: 'Advisors', to: '/agents' },
  { label: 'Journal', to: '/journal' },
];

export default function Navbar() {
  const outletContext = useOutletContext();
  const auth = useAuth();
  const { currency, setCurrency } = useCurrency();
  // Protected pages pass the user through the outlet; public pages use the
  // shared auth state.
  const user = outletContext?.user ?? auth.user;
  const offersEnabled = useFeatureFlag('enable_offers');
  const dealsEnabled = useFeatureFlag('enable_deal_completion');
  const savedSearchesEnabled = useFeatureFlag('enable_saved_searches');
  const setUser = outletContext?.setUser ?? auth.setUser;

  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileHovered, setProfileHovered] = useState(false);
  const [profilePinned, setProfilePinned] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);

  const transparent = isHome && !scrolled;
  const profileMenuOpen = profilePinned || profileHovered;

  useEffect(() => {
    setMobileOpen(false);
    setProfilePinned(false);
    setProfileHovered(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isHome) {
      setScrolled(false);
      return undefined;
    }
    const onScroll = () => setScrolled(window.scrollY > 32);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  useEffect(() => {
    if (user?.role !== 'seller') {
      setVerificationPending(false);
      return undefined;
    }

    let active = true;
    const refresh = () => {
      api
        .get('/users/me/seller-verification')
        .then(({ data }) => {
          if (active) setVerificationPending(data.submitted === false);
        })
        .catch(() => {
          if (active) setVerificationPending(false);
        });
    };

    refresh();
    window.addEventListener('seller-verification-updated', refresh);
    return () => {
      active = false;
      window.removeEventListener('seller-verification-updated', refresh);
    };
  }, [user?._id, user?.role, user?.isVerified]);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const handler = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setProfilePinned(false);
        setProfileHovered(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return undefined;
    }
    let active = true;
    const load = () => {
      api
        .get('/inquiries/unread-count')
        .then(({ data }) => {
          if (active) setUnreadCount(data?.unreadCount || 0);
        })
        .catch(() => {
          if (active) setUnreadCount(0);
        });
    };
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
    }, [user]);

  useMessageStream({
    enabled: Boolean(user),
    onMessage: () => {
      api
        .get('/inquiries/unread-count')
        .then(({ data }) => setUnreadCount(data?.unreadCount || 0))
        .catch(() => {});
    },
  });

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore — still navigate away
    } finally {
      setUser?.(null);
      setSigningOut(false);
      navigate('/login', { replace: true });
    }
  };

  const initials =
    user?.name
      ?.trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'U';

  const primaryButtonClasses = transparent
    ? 'bg-white text-neutral-900 hover:bg-white/90'
    : 'bg-sky-600 text-white hover:bg-sky-700';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        transparent
          ? 'bg-transparent'
          : 'border-b border-neutral-200/70 bg-white/90 shadow-[0_8px_30px_-24px_rgba(15,23,42,0.45)] backdrop-blur-xl'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-6 lg:px-10">
        <div className="flex items-center gap-3">
          {user && (
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className={`rounded-md p-2 transition-colors md:hidden ${
                transparent
                  ? 'text-white hover:bg-white/10'
                  : 'text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}
          <BrandLogo variant={transparent ? 'light' : 'dark'} />
        </div>

        <nav className="hidden flex-1 items-center justify-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  transparent
                    ? isActive
                      ? 'text-white'
                      : 'text-white/70 hover:text-white'
                    : isActive
                      ? 'text-neutral-900'
                      : 'text-neutral-600 hover:text-neutral-900'
                }`
              }
                          >
                {link.label}
              </NavLink>
            ))}
          {user && (
            <NavLink
              to="/inbox"
              className={({ isActive }) =>
                `relative text-sm font-medium transition-colors ${
                  transparent
                    ? isActive
                      ? 'text-white'
                      : 'text-white/70 hover:text-white'
                    : isActive
                      ? 'text-neutral-900'
                      : 'text-neutral-600 hover:text-neutral-900'
                }`
              }
            >
              Messages
              {unreadCount > 0 && (
                <span className="absolute -right-3 -top-2 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
                            )}
            </NavLink>
          )}
          {user && (user.role === 'seller' || user.role === 'admin') && (
            <NavLink
              to="/agent/leads"
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  transparent
                    ? isActive
                      ? 'text-white'
                      : 'text-white/70 hover:text-white'
                    : isActive
                      ? 'text-neutral-900'
                      : 'text-neutral-600 hover:text-neutral-900'
                }`
              }
            >
              Leads
            </NavLink>
          )}
          {user && (user.role === 'seller' || user.role === 'admin') && offersEnabled && (
            <NavLink
              to="/agent/offers"
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  transparent
                    ? isActive
                      ? 'text-white'
                      : 'text-white/70 hover:text-white'
                    : isActive
                      ? 'text-neutral-900'
                      : 'text-neutral-600 hover:text-neutral-900'
                }`
              }
            >
              Offers
            </NavLink>
          )}
          {user && (user.role === 'seller' || user.role === 'admin') && (
            <NavLink
              to="/agent/analytics"
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  transparent
                    ? isActive
                      ? 'text-white'
                      : 'text-white/70 hover:text-white'
                    : isActive
                      ? 'text-neutral-900'
                      : 'text-neutral-600 hover:text-neutral-900'
                }`
              }
            >
              Analytics
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <select
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            aria-label="Currency"
            className={`h-9 rounded-full border px-3 text-sm transition-colors ${
              transparent
                ? 'border-white/30 bg-white/10 text-white'
                : 'border-neutral-300 bg-white text-neutral-700'
            }`}
          >
            <option value="USD">USD</option>
            <option value="INR">INR</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
          {!user ? (
            <>
              <Link
                to="/login"
                className={`hidden text-sm font-medium transition-colors sm:inline ${
                  transparent
                    ? 'text-white/80 hover:text-white'
                    : 'text-neutral-700 hover:text-neutral-900'
                }`}
              >
                {'Sign in'}
              </Link>
              <Link to="/signup">
                <Button
                  className={`h-10 rounded-full px-5 ${primaryButtonClasses}`}
                                >
                {'Get started'}
                </Button>
              </Link>
            </>
          ) : (
            <>
              <NotificationBell transparent={transparent} />
              <div
                ref={menuRef}
                className="relative"
                onMouseEnter={() => setProfileHovered(true)}
                onMouseLeave={() => setProfileHovered(false)}
              >
                <button
                  type="button"
                  onClick={() => setProfilePinned((pinned) => !pinned)}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-2 transition-all duration-200 ${
                    profileMenuOpen ? 'shadow-sm' : ''
                  } ${
                    transparent ? 'hover:bg-white/10' : 'hover:bg-neutral-100'
                  } ${transparent ? 'border-white/10' : 'border-neutral-200/70'}`}
                >
                  <span
                    className={`relative flex size-8 items-center justify-center overflow-hidden rounded-full font-serif text-xs font-semibold transition-colors ${
                      transparent
                        ? 'bg-white/20 text-white'
                        : 'bg-neutral-100 text-black'
                    }`}
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                    {verificationPending && (
                      <span
                        aria-label="Seller verification pending"
                        className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-amber-500"
                      />
                    )}
                  </span>
                  <span
                    title={user.name}
                    className={`hidden max-w-28 truncate text-sm font-medium sm:block ${
                      transparent ? 'text-white' : 'text-neutral-900'
                    }`}
                  >
                    {user.name}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${
                      profileMenuOpen ? 'rotate-180' : ''
                    } ${transparent ? 'text-white/70' : 'text-neutral-500'}`}
                  />
                </button>

                {profileMenuOpen && (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute right-0 top-full h-2 w-[22rem] max-w-[calc(100vw-2rem)]"
                    />
                    <div
                      role="menu"
                      className="pv-navbar-dropdown pv-profile-menu absolute right-0 top-full mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_18px_50px_-18px_rgba(15,23,42,0.35)]"
                    >
                    <div className="border-b border-neutral-100 bg-neutral-50/70 px-4 py-3">
                      <p className="truncate text-sm font-medium text-neutral-900">
                        {user.name}
                      </p>
                      <p className="truncate text-xs capitalize text-neutral-500">
                        {user.role}
                      </p>
                    </div>
                    <div className="max-h-[min(32rem,calc(100vh-10rem))] overflow-y-auto p-2">
                      {/* Account */}
                      <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Account</p>
                      <Link to="/profile" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                        <UserIcon size={16} aria-hidden="true" />
                        Profile
                      </Link>
                      <Link to="/saved" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                        <Heart size={16} aria-hidden="true" />
                        Saved listings
                      </Link>
                      {savedSearchesEnabled && (
                        <Link to="/saved-searches" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                          <Bookmark size={16} aria-hidden="true" />
                          Saved searches
                        </Link>
                      )}
                      {(user.role === 'buyer' || user.role === 'admin') && (
                        <Link to="/appointments" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                          My appointments
                        </Link>
                      )}
                      {offersEnabled && (user.role === 'buyer' || user.role === 'admin') && (
                        <Link to="/offers" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                          My offers
                        </Link>
                      )}
                      {dealsEnabled && (user.role === 'buyer' || user.role === 'admin') && (
                        <Link to="/deals" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                          My deals
                        </Link>
                      )}
                      <Link to="/my-reviews" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                        My reviews
                      </Link>

                      {/* Selling */}
                      {user.role === 'seller' && (
                        <>
                          <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Selling</p>
                          <Link to="/my-listings" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <Plus size={16} aria-hidden="true" />
                            My listings
                          </Link>
                          <Link to="/profile#seller-verification" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Seller verification
                            {verificationPending && (
                              <span className="ml-auto size-2 rounded-full bg-amber-500" />
                            )}
                          </Link>
                        </>
                      )}

                      {/* Agent */}
                      {(user.role === 'seller' || user.role === 'admin') && (
                        <>
                          <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Agent</p>
                          {dealsEnabled && (
                            <Link to="/agent/deals" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                              Manage deals
                            </Link>
                          )}
                          <Link to="/agent/appointments" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            Manage appointments
                          </Link>
                        </>
                      )}

                      {/* Admin */}
                      {user.role === 'admin' && (
                        <>
                          <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Admin</p>
                          <Link to="/admin/listings" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Review listings
                          </Link>
                          <Link to="/admin/agents" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Agent approvals
                          </Link>
                          <Link to="/admin/users" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Users
                          </Link>
                          <Link to="/admin/moderation/queue" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Moderation
                          </Link>
                          <Link to="/admin/analytics" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Platform analytics
                          </Link>
                          <Link to="/admin/decisions" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Decisions
                          </Link>
                          <Link to="/admin/audit" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Audit Trail
                          </Link>
                          <Link to="/admin/feature-flags" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Feature Flags
                          </Link>
                          <Link to="/admin/announcements" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Announcements
                          </Link>
                          <Link to="/admin/content" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            Content
                          </Link>
                          <Link to="/admin/deals" role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50">
                            <ShieldCheck size={16} aria-hidden="true" />
                            All deals
                          </Link>
                        </>
                      )}
                    </div>
                    <div className="border-t border-neutral-100">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="flex w-full items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-60"
                      >
                        <LogOut size={16} aria-hidden="true" />
                        {signingOut ? 'Signing out…' : 'Sign out'}
                      </button>
                    </div>
                  </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {mobileOpen && user && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto overscroll-contain border-t border-neutral-200 bg-white md:hidden">
          <nav className="mx-auto max-w-7xl space-y-1 px-6 py-4">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Account</p>
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              Profile
            </NavLink>
            <NavLink
              to="/saved"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              Saved listings
            </NavLink>
            <NavLink
              to="/inbox"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              Messages
            </NavLink>
            {savedSearchesEnabled && (
            <NavLink
              to="/saved-searches"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              Saved searches
            </NavLink>
            )}
            {(user.role === 'buyer' || user.role === 'admin') && (
            <NavLink
              to="/appointments"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              My appointments
            </NavLink>
            )}
            {offersEnabled && (user.role === 'buyer' || user.role === 'admin') && (
            <NavLink
              to="/offers"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              My offers
            </NavLink>
            )}
            {dealsEnabled && (user.role === 'buyer' || user.role === 'admin') && (
            <NavLink
              to="/deals"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              My deals
            </NavLink>
            )}
            <NavLink
              to="/my-reviews"
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`
              }
            >
              My reviews
            </NavLink>
                        {user.role === 'seller' && (
              <details className="group" open>
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  <span>Selling</span>
                  <Plus size={14} strokeWidth={3} className="group-open:hidden" />
                  <Minus size={14} strokeWidth={3} className="hidden group-open:block" />
                </summary>
                <NavLink
                to="/my-listings"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                My listings
              </NavLink>
                <NavLink
                to="/profile#seller-verification"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Seller verification
              </NavLink>
              </details>
            )}
            {(user.role === 'seller' || user.role === 'admin') && (
              <details className="group" open>
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  <span>Agent</span>
                  <Plus size={14} strokeWidth={3} className="group-open:hidden" />
                  <Minus size={14} strokeWidth={3} className="hidden group-open:block" />
                </summary>
                <NavLink
                to="/agent/leads"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Leads
              </NavLink>
                <NavLink
                to="/agent/analytics"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Analytics
              </NavLink>
            {offersEnabled && (
              <NavLink
                to="/agent/offers"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Offers
              </NavLink>
            )}
            {dealsEnabled && (
              <NavLink
                to="/agent/deals"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Deals
              </NavLink>
            )}
                <NavLink
                to="/agent/appointments"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Appointments
              </NavLink>
              </details>
            )}
            {user.role === 'seller' && (
              <NavLink
                to="/profile#seller-verification"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Seller verification
              </NavLink>
            )}
            {user.role === 'admin' && (
              <details className="group" open>
                <summary className="flex cursor-pointer list-none items-center justify-between px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  <span>Admin</span>
                  <Plus size={14} strokeWidth={3} className="group-open:hidden" />
                  <Minus size={14} strokeWidth={3} className="hidden group-open:block" />
                </summary>
              <NavLink
                to="/admin/listings"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Review listings
              </NavLink>
              <NavLink
                to="/admin/agents"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                                Agent approvals
              </NavLink>
              <NavLink
                to="/admin/users"
                className={({ isActive }) =>
                  `block rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-neutral-100 text-neutral-900'
                      : 'text-neutral-700 hover:bg-neutral-50'
                  }`
                }
              >
                Users
              </NavLink>
              <NavLink to="/admin/moderation/queue" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Moderation
              </NavLink>
              <NavLink to="/admin/analytics" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Platform analytics
              </NavLink>
              <NavLink to="/admin/decisions" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Decisions
              </NavLink>
              <NavLink to="/admin/audit" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Audit Trail
              </NavLink>
              <NavLink to="/admin/feature-flags" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Feature Flags
              </NavLink>
              <NavLink to="/admin/announcements" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Announcements
              </NavLink>
              <NavLink to="/admin/content" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                Content
              </NavLink>
              <NavLink to="/admin/deals" className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-neutral-100 text-neutral-900' : 'text-neutral-700 hover:bg-neutral-50'}`}>
                All deals
              </NavLink>
              </details>
            )}
            {user.role === 'seller' && (
              <Link
                to="/listings/new"
                className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                <Plus size={16} aria-hidden="true" />
                Add listing
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
