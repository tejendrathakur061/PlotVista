import { Link, useOutletContext } from 'react-router';

export default function ProfileMenu({
  mobile = false,
  scrolled = false,
  onClick,
}) {
  const { user } = useOutletContext();
  const initials =
    user?.name
      ?.trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'U';

  return (
    <Link
      to="/profile"
      onClick={onClick}
      aria-label="Open profile page"
      className={
        mobile
          ? 'flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-neutral-800 transition-colors hover:bg-neutral-100'
          : `flex h-10 shrink-0 items-center gap-2 rounded-full px-2 text-sm font-medium transition-colors ${
              scrolled
                ? 'text-neutral-700 hover:bg-neutral-100'
                : 'text-white hover:bg-white/10'
            }`
      }
    >
      <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-200 text-xs font-semibold text-neutral-700">
        {user?.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          initials
        )}
      </span>
      <span className={mobile ? 'flex-1' : 'max-w-28 truncate'}>
        {mobile ? 'Profile' : user?.name || 'Profile'}
      </span>
    </Link>
  );
}
