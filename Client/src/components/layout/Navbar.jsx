import { useEffect, useRef, useState } from 'react';
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useOutletContext,
} from 'react-router';
import {
  ChevronDown,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/shared/BrandLogo';
import { useAuth } from '@/components/AuthProvider';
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
  // Protected pages pass the user through the outlet; public pages use the
  // shared auth state.
  const user = outletContext?.user ?? auth.user;
  const setUser = outletContext?.setUser ?? auth.setUser;

  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [verificationPending, setVerificationPending] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);

  const transparent = isHome && !scrolled;

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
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
    if (!menuOpen) return undefined;
    const handler = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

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
    : 'bg-neutral-900 text-white hover:bg-neutral-800';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        transparent
          ? 'bg-transparent'
          : 'border-b border-neutral-200/60 bg-white/85 backdrop-blur-md'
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

        <nav className="hidden flex-1 items-center gap-8 md:flex">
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
        </nav>

        <div className="flex items-center gap-3">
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
                Sign in
              </Link>
              <Link to="/signup">
                <Button
                  className={`h-10 rounded-full px-5 ${primaryButtonClasses}`}
                >
                  Get started
                </Button>
              </Link>
            </>
          ) : (
            <>
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors ${
                    transparent ? 'hover:bg-white/10' : 'hover:bg-neutral-100'
                  }`}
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
                    className={
                      transparent ? 'text-white/70' : 'text-black'
                    }
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-lg"
                  >
                    <div className="border-b border-neutral-100 px-4 py-3">
                      <p className="truncate text-sm font-medium text-neutral-900">
                        {user.name}
                      </p>
                      <p className="truncate text-xs capitalize text-neutral-500">
                        {user.role}
                      </p>
                    </div>
                    <ul className="py-1">
                      <li>
                        <Link
                          to="/profile"
                          role="menuitem"
                          className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50"
                        >
                          <UserIcon size={16} aria-hidden="true" />
                          Profile
                        </Link>
                      </li>
                      {user.role === 'seller' && (
                        <li>
                          <Link
                            to="/my-listings"
                            role="menuitem"
                            className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50"
                          >
                            <Plus size={16} aria-hidden="true" />
                            My listings
                          </Link>
                        </li>
                      )}
                      {user.role === 'admin' && (
                        <li>
                          <Link
                            to="/admin/listings"
                            role="menuitem"
                            className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50"
                          >
                            <ShieldCheck size={16} aria-hidden="true" />
                            Review listings
                          </Link>
                        </li>
                      )}
                      {user.role === 'admin' && (
                        <li>
                          <Link
                            to="/admin/agents"
                            role="menuitem"
                            className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50"
                          >
                            <ShieldCheck size={16} aria-hidden="true" />
                            Agent approvals
                          </Link>
                        </li>
                      )}
                      {user.role === 'seller' && (
                        <li>
                          <Link
                            to="/profile#seller-verification"
                            role="menuitem"
                            className="flex items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50"
                          >
                            <ShieldCheck size={16} aria-hidden="true" />
                            Seller verification
                            {verificationPending && (
                              <span className="ml-auto size-2 rounded-full bg-amber-500" />
                            )}
                          </Link>
                        </li>
                      )}
                    </ul>
                    <div className="border-t border-neutral-100">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="flex w-full items-center gap-2 px-4 py-2 text-sm text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-60"
                      >
                        <LogOut size={16} aria-hidden="true" />
                        {signingOut ? 'Signing out...' : 'Sign out'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {mobileOpen && user && (
        <div className="border-t border-neutral-200 bg-white md:hidden">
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
            {user.role === 'seller' && (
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
            )}
            {user.role === 'admin' && (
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
            )}
            {user.role === 'admin' && (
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
            )}
            {user.role === 'seller' && (
              <Link
                to="/listings/new"
                className="mt-2 flex items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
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
