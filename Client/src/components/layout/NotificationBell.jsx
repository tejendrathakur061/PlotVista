import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api from '@/lib/api';
import { getNotificationTitle } from '@/lib/notificationTitles';

const POLL_INTERVAL = 60000;

export default function NotificationBell({ transparent = false }) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef(null);
  const notificationOpen = open || hovered;
  // Bumped on every local read change so responses that started before the
  // change cannot overwrite the new read state or unread count.
  const stateVersionRef = useRef(0);
  // Notifications marked read in this session. Merged into every list fetch.
  const readIdsRef = useRef(new Set());

  const fetchCount = useCallback(async () => {
    const version = stateVersionRef.current;
    try {
      const { data } = await api.get('/notifications/unread-count');
      if (version !== stateVersionRef.current) return;
      setCount(Number(data?.count) || 0);
    } catch {
      // ignore
    }
  }, []);

  const fetchList = useCallback(async () => {
    const version = stateVersionRef.current;
    setLoading(true);
    try {
      const { data } = await api.get('/notifications');
      const list = Array.isArray(data?.items) ? data.items : [];
      const readIds = readIdsRef.current;
      const merged = list.map((item) =>
        readIds.has(item.id) && !item.read
          ? { ...item, read: true, readAt: new Date().toISOString() }
          : item,
      );
      setItems(merged);
      // If a local read happened while this request was in flight, the count
      // from the server may be stale. Recompute from the merged list instead.
      if (version !== stateVersionRef.current) return;
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  useEffect(() => {
    let intervalId = null;
    const start = () => {
      if (intervalId) return;
      intervalId = setInterval(() => {
        if (!document.hidden) fetchCount();
      }, POLL_INTERVAL);
    };
    const stop = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        fetchCount();
        start();
      }
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchCount]);

  useEffect(() => {
    if (!notificationOpen) return undefined;
    fetchList();
    fetchCount();
    const handler = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setOpen(false);
        setHovered(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [notificationOpen, fetchList, fetchCount]);

  const handleToggle = () => {
    setOpen((value) => !value);
  };

  const markRead = async (notification) => {
    if (notification.read) return;
    try {
      await api.post(`/notifications/${notification.id}/read`);
    } catch {
      return;
    }
    stateVersionRef.current += 1;
    readIdsRef.current.add(notification.id);
    const readAt = new Date().toISOString();
    setItems((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, read: true, readAt } : item,
      ),
    );
    setCount((current) => Math.max(0, current - 1));
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
    } catch {
      return;
    }
    stateVersionRef.current += 1;
    const readAt = new Date().toISOString();
    readIdsRef.current = new Set(items.map((item) => item.id));
    setItems((current) =>
      current.map((item) => ({ ...item, read: true, readAt: item.readAt || readAt })),
    );
    setCount(0);
  };

  return (
    <div
      ref={panelRef}
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={notificationOpen}
        className={`relative rounded-full p-2 transition-colors ${
          transparent
            ? 'text-white hover:bg-white/10'
            : 'text-neutral-700 hover:bg-neutral-100'
        }`}
      >
        <Bell size={18} aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-sky-600 px-1 text-[10px] font-semibold text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {notificationOpen && (
        <div className="pv-navbar-dropdown absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-[0_18px_50px_-18px_rgba(15,23,42,0.35)]">
          <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
            <p className="text-sm font-medium text-neutral-900">Notifications</p>
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-neutral-900"
            >
              <CheckCheck size={14} aria-hidden="true" />
              Mark all read
            </button>
          </div>
          <div className="max-h-[min(22rem,calc(100vh-10rem))] overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-neutral-500">Loading…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-sm text-neutral-500">
                No notifications yet.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => markRead(item)}
                      className={`block w-full px-4 py-3 text-left transition-colors hover:bg-neutral-50 ${
                        item.read ? 'font-normal' : 'font-semibold'
                      }`}
                    >
                      <p className="text-sm text-neutral-900">
                        {getNotificationTitle(item)}
                      </p>
                      {item.payload?.message && (
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {item.payload.message}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
