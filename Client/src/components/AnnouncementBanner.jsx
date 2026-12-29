import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import api from '@/lib/api';
import * as memoryCache from '@/lib/memoryCache';

const DISMISSED_KEY = 'dismissed_announcements';

const styleClasses = {
  info: 'border-neutral-200 bg-neutral-50 text-neutral-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};

const readDismissed = () => {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function AnnouncementBanner() {
  const { user } = useAuth();
  const [announcement, setAnnouncement] = useState(null);

  useEffect(() => {
    let active = true;
    const cached = memoryCache.get('announcements-active');
    if (cached) {
      const list = Array.isArray(cached?.announcements) ? cached.announcements : [];
      if (user) setAnnouncement(list[0] || null);
      else {
        const dismissed = readDismissed();
        setAnnouncement(list.find((item) => !dismissed.includes(item.id)) || null);
      }
      return;
    }
    api
      .get('/announcements/active')
      .then(({ data }) => {
        memoryCache.set('announcements-active', data, 5 * 60 * 1000);
        if (!active) return;
        const list = Array.isArray(data?.announcements) ? data.announcements : [];
        if (user) {
          setAnnouncement(list[0] || null);
          return;
        }
        const dismissed = readDismissed();
        const next = list.find((item) => !dismissed.includes(item.id));
        setAnnouncement(next || null);
      })
      .catch(() => {
        if (active) setAnnouncement(null);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const dismiss = async () => {
    if (!announcement) return;
    if (user) {
      try {
        await api.post(`/announcements/${announcement.id}/dismiss`);
      } catch {
        // Hide locally even if the request fails.
      }
    } else {
      const dismissed = readDismissed();
      if (!dismissed.includes(announcement.id)) {
        dismissed.push(announcement.id);
        try {
          localStorage.setItem(DISMISSED_KEY, JSON.stringify(dismissed));
        } catch {
          // Ignore storage errors.
        }
      }
    }
    setAnnouncement(null);
  };

  if (!announcement) return null;

  const classes = styleClasses[announcement.style] || styleClasses.info;

  return (
    <div className={`border-b ${classes}`}>
      <div className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex items-start justify-between gap-4 py-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium">{announcement.title}</p>
          <p className="text-sm opacity-90">{announcement.body}</p>
          {announcement.actionUrl && (
            <a
              href={announcement.actionUrl}
              className="inline-block text-sm font-medium underline underline-offset-4"
            >
              {announcement.actionLabel || 'Learn more'}
            </a>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss announcement"
          className="shrink-0 rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
