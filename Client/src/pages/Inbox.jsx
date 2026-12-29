import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import {
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  Flag,
  MessageCircle,
  Paperclip,
  Pencil,
  Search,
  Send,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import EmptyState from '@/components/shared/EmptyState';
import { useToast } from '@/components/shared/useToast';
import { useAuth } from '@/components/AuthProvider';
import { useMessageStream } from '@/hooks/useMessageStream';
import api from '@/lib/api';
import ReportModal from '@/components/shared/ReportModal';
import BackButton from '@/components/shared/BackButton';

function relativeTime(value) {
  if (!value) return '';
  const now = Date.now();
  const then = new Date(value).getTime();
  const diff = Math.round((then - now) / 1000);
  const abs = Math.abs(diff);
  if (abs < 60) return diff >= 0 ? 'just now' : `${abs}s ago`;
  if (abs < 3600) return `${Math.round(abs / 60)} min ago`;
  if (abs < 86400) return `${Math.round(abs / 3600)} h ago`;
  return new Date(value).toLocaleDateString();
}

function Avatar({ name = '', size = 'size-10' }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  return (
    <span
      aria-hidden="true"
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-sky-50 text-xs font-semibold text-sky-700`}
    >
      {initials || '?'}
    </span>
  );
}

export default function Inbox() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { id: routeThreadId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [leadStatuses, setLeadStatuses] = useState([]);
  const [listingId, setListingId] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [q, setQ] = useState('');
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTargetId, setReportTargetId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [listingOptions, setListingOptions] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteBody, setNoteBody] = useState('');
  const [reminders, setReminders] = useState([]);
  const [reminderAt, setReminderAt] = useState('');
  const [reminderNote, setReminderNote] = useState('');
  const [typingState, setTypingState] = useState(null);
  const typingTimerRef = useRef(null);
  const lastTypingSentRef = useRef(0);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState('');
  const [deleteMessageId, setDeleteMessageId] = useState(null);

  const loadThreads = async () => {
    try {
      const params = {};
      const isAgentUser = user?.role === 'seller' || user?.role === 'admin';
      if (isAgentUser) {
        if (leadStatuses.length) params.leadStatus = leadStatuses.join(',');
        if (listingId) params.listingId = listingId;
        if (unreadOnly) params.unread = '1';
        if (q.trim()) params.q = q.trim();
      }
      const { data } = await api.get('/inquiries', { params });
      setThreads(data.threads || []);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not load inbox',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      loadThreads();
      if (active) {
        api.get(`/inquiries/${active._id}`).then(({ data }) => {
          setMessages(data.messages || []);
        }).catch(() => {});
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [active]);

  // Initialize filters from URL once.
  useEffect(() => {
    const ls = searchParams.get('status');
    if (ls) setLeadStatuses(ls.split(',').map((s) => s.trim()).filter(Boolean));
    const lid = searchParams.get('listingId');
    if (lid) setListingId(lid);
    if (searchParams.get('unread') === '1') setUnreadOnly(true);
    const query = searchParams.get('q');
    if (query) setQ(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync filters to URL + reload threads.
  useEffect(() => {
    const isAgentUser = user?.role === 'seller' || user?.role === 'admin';
    if (isAgentUser) {
      const next = new URLSearchParams();
      if (leadStatuses.length) next.set('status', leadStatuses.join(','));
      if (listingId) next.set('listingId', listingId);
      if (unreadOnly) next.set('unread', '1');
      if (q.trim()) next.set('q', q.trim());
      setSearchParams(next, { replace: true });
    }
    loadThreads().then(() => {
      if (routeThreadId) {
        setThreadLoading(true);
        api.get(`/inquiries/${routeThreadId}`).then(({ data }) => {
          setActive(data.thread);
          setMessages(data.messages || []);
          api.post(`/inquiries/${routeThreadId}/mark-read`).catch(() => {});
        }).catch(() => {}).finally(() => setThreadLoading(false));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadStatuses, listingId, unreadOnly, q, routeThreadId, user?.role]);

  useMessageStream({
    enabled: Boolean(user),
    onMessage: (payload) => {
      setThreads((prev) => [...prev]);
      loadThreads();
      if (active && payload.threadId === active._id) {
        setTypingState(null);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        setMessages((prev) => {
          if (prev.some((m) => m._id === payload.message?._id)) return prev;
          return [...prev, payload.message];
        });
      } else {
        showToast({
          type: 'info',
          title: 'New message',
          description: payload.message?.body?.slice(0, 80) || 'You received a new message.',
        });
      }
    },
    onTyping: (payload) => {
      if (!active || payload.threadId !== active._id) return;
      if (payload.userId === user?._id) return;
      setTypingState(payload);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => {
        setTypingState(null);
      }, 5000);
    },
    onMessageEdited: (payload) => {
      if (!active || payload.threadId !== active._id) return;
      setMessages((prev) =>
        prev.map((m) =>
          m._id === payload.messageId
            ? { ...m, body: payload.body, editedAt: payload.editedAt }
            : m,
        ),
      );
    },
    onMessageDeleted: (payload) => {
      if (!active || payload.threadId !== active._id) return;
      setMessages((prev) =>
        prev.map((m) =>
          m._id === payload.messageId
            ? {
                ...m,
                body: 'This message was deleted.',
                attachments: [],
                deletedAt: new Date().toISOString(),
              }
            : m,
        ),
      );
    },
  });

  const openThread = async (thread) => {
    setActive(thread);
    setMessages([]);
    setThreadLoading(true);
    try {
      const { data } = await api.get(`/inquiries/${thread._id}`);
      setActive(data.thread);
      setMessages(data.messages || []);
      await api.post(`/inquiries/${thread._id}/mark-read`);
      loadThreads();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not open thread',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setThreadLoading(false);
    }
  };

  const isAgent = user?.role === 'seller' || user?.role === 'admin';

  useEffect(() => {
    if (!isAgent) return;
    api.get('/inquiries').then(({ data }) => {
      const map = new Map();
      (data.threads || []).forEach((t) => {
        const id = t.listingId?._id || t.listingId;
        if (id && !map.has(String(id))) {
          map.set(String(id), t.listingId?.title || 'Listing');
        }
      });
      setListingOptions(Array.from(map.entries()).map(([id, title]) => ({ id, title })));
    }).catch(() => {});
  }, [isAgent]);

  const loadNotes = async (threadId) => {
    if (!isAgent) return;
    try {
      const { data } = await api.get(`/inquiries/${threadId}/notes`);
      setNotes(data.notes || []);
    } catch {
      setNotes([]);
    }
  };

  const loadReminders = async (threadId) => {
    if (!isAgent) return;
    try {
      const { data } = await api.get(`/inquiries/${threadId}/reminders`);
      setReminders(data.reminders || []);
    } catch {
      setReminders([]);
    }
  };

  useEffect(() => {
    if (active && isAgent) {
      loadNotes(active._id);
      loadReminders(active._id);
    } else {
      setNotes([]);
      setReminders([]);
    }
  }, [active?._id, isAgent]);

  const addNote = async () => {
    if (!active || !noteBody.trim()) return;
    try {
      await api.post(`/inquiries/${active._id}/notes`, { body: noteBody.trim() });
      setNoteBody('');
      await loadNotes(active._id);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not add note',
        description: error.response?.data?.message || error.message,
      });
    }
  };

  const deleteNote = async (noteId) => {
    if (!active) return;
    try {
      await api.delete(`/inquiries/${active._id}/notes/${noteId}`);
      await loadNotes(active._id);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not delete note',
        description: error.response?.data?.message || error.message,
      });
    }
  };

  const addReminder = async () => {
    if (!active || !reminderAt) return;
    try {
      await api.post(`/inquiries/${active._id}/reminders`, {
        remindAt: new Date(reminderAt).toISOString(),
        note: reminderNote.trim() || undefined,
      });
      setReminderAt('');
      setReminderNote('');
      await loadReminders(active._id);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not add reminder',
        description: error.response?.data?.message || error.message,
      });
    }
  };

  const cancelReminder = async (reminderId) => {
    if (!active) return;
    try {
      await api.delete(`/inquiries/${active._id}/reminders/${reminderId}`);
      await loadReminders(active._id);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not cancel reminder',
        description: error.response?.data?.message || error.message,
      });
    }
  };

  const sendReply = async () => {
    if ((!reply.trim() && attachments.length === 0) || !active) return;
    setSending(true);
    try {
      const formData = new FormData();
      formData.append('body', reply.trim());
      attachments.forEach((file) => formData.append('attachments', file));
      await api.post(`/inquiries/${active._id}/messages`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setReply('');
      setAttachments([]);
      const { data } = await api.get(`/inquiries/${active._id}`);
      setMessages(data.messages || []);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not send',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setSending(false);
    }
  };

  const visibleThreads =
    filter === 'unread'
      ? threads.filter((t) => t.unreadCount > 0)
      : filter === 'closed'
        ? threads.filter((t) => t.status === 'closed')
        : threads.filter((t) => t.status !== 'closed');

  const unreadCount = threads.filter((t) => t.unreadCount > 0).length;

  const scrollArea =
    '[scrollbar-color:#d6d3d1_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-stone-300 [&::-webkit-scrollbar-track]:bg-transparent';

  const activeOtherReadAt = active
    ? isAgent
      ? active.buyerLastReadAt
      : active.agentLastReadAt
    : null;

  const tabCounts = {
    all: threads.filter((t) => t.status !== 'closed').length,
    unread: unreadCount,
    closed: threads.filter((t) => t.status === 'closed').length,
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-6 pb-24 pt-28 sm:px-8 lg:px-12"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          <BackButton to="/" label="Back" className="mb-6" />

          {/* HEADER CARD */}
          <header className="relative overflow-hidden rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-sky-50 blur-3xl"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 sm:size-14">
                  <MessageCircle size={24} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <p className="inline-flex items-center rounded-full bg-sky-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-700">
                    Inbox
                  </p>
                  <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                    Messages
                  </h1>
                  <p className="mt-2 max-w-xl text-sm text-neutral-500">
                    {isAgent
                      ? 'Reply to buyers and keep track of each lead.'
                      : 'Talk to agents about the listings you like.'}
                  </p>
                </div>
              </div>
              {!loading && threads.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-neutral-700">
                    {visibleThreads.length}{' '}
                    {visibleThreads.length === 1 ? 'conversation' : 'conversations'}
                  </span>
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-medium text-white">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
              )}
            </div>
          </header>

          {loading ? (
            <div className="mt-6 grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]" aria-busy="true">
              <div className="space-y-3">
                {[0, 1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-3"
                  >
                    <div className="pv-shimmer size-14 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-2 py-1">
                      <div className="pv-shimmer h-3.5 w-3/4 rounded" />
                      <div className="pv-shimmer h-3 w-1/2 rounded" />
                      <div className="pv-shimmer h-3 w-full rounded" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden min-h-[32rem] rounded-3xl border border-stone-200 bg-white p-6 lg:block">
                <div className="pv-shimmer h-9 w-1/2 rounded-xl" />
                <div className="mt-8 space-y-4">
                  <div className="pv-shimmer h-14 w-2/3 rounded-2xl" />
                  <div className="pv-shimmer ml-auto h-14 w-1/2 rounded-2xl" />
                  <div className="pv-shimmer h-14 w-3/5 rounded-2xl" />
                </div>
              </div>
            </div>
          ) : threads.length === 0 ? (
            <div className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-10">
              <EmptyState
                title="No conversations yet"
                description={
                  isAgent
                    ? 'Inquiries from buyers about your listings will appear here. You can reply and track leads from this page.'
                    : 'Message an agent from a listing page and your conversations will appear here.'
                }
                actionLabel={isAgent ? 'View my listings' : 'Browse listings'}
                actionTo={isAgent ? '/my-listings' : '/search'}
              />
            </div>
          ) : (
            <>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {[
                  ['all', 'All'],
                  ['unread', 'Unread'],
                  ['closed', 'Closed'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                      filter === value
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-stone-200 bg-white text-neutral-700 hover:border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    {label}
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                        filter === value
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 text-neutral-600'
                      }`}
                    >
                      {tabCounts[value]}
                    </span>
                  </button>
                ))}
              </div>

              {isAgent && (
                <div className="mt-4 flex flex-col gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">
                      Lead status
                    </span>
                    {[
                      'new',
                      'contacted',
                      'viewing',
                      'negotiating',
                      'closed',
                      'lost',
                    ].map((s) => {
                      const selected = leadStatuses.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setLeadStatuses((prev) =>
                              selected
                                ? prev.filter((v) => v !== s)
                                : [...prev, s],
                            )
                          }
                          className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium capitalize transition-colors ${
                            selected
                              ? 'border-sky-600 bg-sky-50 text-sky-800'
                              : 'border-stone-200 bg-white text-neutral-700 hover:border-sky-200'
                          }`}
                        >
                          {selected && (
                            <Check size={12} aria-hidden="true" />
                          )}
                          {s}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={listingId}
                      onChange={(e) => setListingId(e.target.value)}
                      aria-label="Filter by listing"
                      className="h-10 min-w-0 max-w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-neutral-900 sm:max-w-xs"
                    >
                      <option value="">All listings</option>
                      {listingOptions.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm text-neutral-700">
                      <input
                        type="checkbox"
                        checked={unreadOnly}
                        onChange={(e) => setUnreadOnly(e.target.checked)}
                        className="size-4 accent-sky-600"
                      />
                      Unread only
                    </label>
                    <div className="relative min-w-0 flex-1 sm:max-w-xs">
                      <Search
                        size={15}
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                      />
                      <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search buyer…"
                        aria-label="Search buyer"
                        className="h-10 w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-start">
                {/* CONVERSATION LIST */}
                <div className="min-w-0 rounded-3xl border border-stone-200 bg-white p-2 shadow-sm lg:sticky lg:top-24">
                  <ul
                    aria-label="Conversations"
                    className={`flex max-h-[32rem] w-full flex-col gap-1 overflow-y-auto pr-0.5 ${scrollArea}`}
                  >
                    {visibleThreads.length === 0 && (
                      <li className="rounded-2xl border border-dashed border-stone-300 px-4 py-10 text-center text-sm text-neutral-500">
                        No conversations match this filter.
                      </li>
                    )}
                    {visibleThreads.map((thread) => {
                      const cover =
                        thread.listingId?.coverPhotoUrl ||
                        thread.listingId?.photos?.[0]?.thumbnailUrl ||
                        thread.listingId?.photos?.[0]?.cardUrl ||
                        thread.listingId?.photos?.[0]?.url;
                      const isSelected = active?._id === thread._id;
                      const unread = thread.unreadCount > 0;
                      const personName = isAgent
                        ? thread.buyerId?.name || 'Buyer'
                        : thread.agentId?.name || 'Agent';
                      return (
                        <li key={thread._id} className="shrink-0">
                          <button
                            type="button"
                            onClick={() => openThread(thread)}
                            className={`relative flex w-full gap-3 rounded-2xl p-3 text-left transition-colors ${
                              isSelected
                                ? 'bg-sky-50 ring-1 ring-inset ring-sky-200'
                                : 'hover:bg-stone-50'
                            }`}
                          >
                            {isSelected && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-y-3 left-0 w-1 rounded-full bg-sky-600"
                              />
                            )}
                            {cover ? (
                              <img
                                src={cover}
                                alt=""
                                className="size-14 shrink-0 rounded-xl object-cover"
                              />
                            ) : (
                              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-stone-100 text-neutral-400">
                                <Building2 size={18} aria-hidden="true" />
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  className={`truncate text-sm text-neutral-900 ${
                                    unread ? 'font-semibold' : 'font-medium'
                                  }`}
                                >
                                  {thread.listingId?.title || 'Listing'}
                                </p>
                                {unread && (
                                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 px-1.5 text-[10px] font-semibold text-white">
                                    {thread.unreadCount}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 flex items-center gap-1.5 truncate text-xs font-medium text-neutral-700">
                                <span
                                  aria-hidden="true"
                                  className={`size-1.5 shrink-0 rounded-full ${
                                    unread ? 'bg-sky-600' : 'bg-stone-300'
                                  }`}
                                />
                                {personName}
                              </p>
                              <p
                                className={`mt-1 truncate text-xs ${
                                  unread ? 'text-neutral-700' : 'text-neutral-500'
                                }`}
                              >
                                {thread.lastMessagePreview || 'No messages yet'}
                              </p>
                              <div className="mt-1.5 flex items-center justify-between gap-2">
                                <span
                                  className="text-[11px] text-neutral-400"
                                  title={new Date(thread.lastMessageAt).toLocaleString()}
                                >
                                  {relativeTime(thread.lastMessageAt)}
                                </span>
                                {thread.status === 'closed' && (
                                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-neutral-600">
                                    Closed
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* CHAT PANEL */}
                <section className="flex min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
                  {!active ? (
                    <div className="grid flex-1 place-items-center bg-linear-to-b from-stone-50/60 to-white p-8 text-center">
                      <div>
                        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                          <MessageCircle size={24} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <p className="mt-4 font-serif text-lg font-semibold text-neutral-900">
                          Select a conversation
                        </p>
                        <p className="mx-auto mt-1 max-w-xs text-sm text-neutral-500">
                          Choose a thread to read and reply to messages.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 bg-stone-50/60 p-5 sm:p-6">
                        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                          <Avatar
                            name={
                              isAgent
                                ? active.buyerId?.name || 'Buyer'
                                : active.agentId?.name || 'Agent'
                            }
                            size="size-11"
                          />
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-600">
                              {isAgent
                                ? `Buyer · ${active.buyerId?.name || 'Buyer'}`
                                : `Agent · ${active.agentId?.name || 'Agent'}`}
                            </p>
                            <h2 className="mt-1 font-serif text-xl font-semibold text-neutral-900 sm:text-2xl">
                              {active.listingId?.title || 'Listing'}
                            </h2>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {active.listingId?.stage === 'active' && (
                                <a
                                  href={`/listings/${active.listingId?._id || active.listingId}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 text-xs font-medium text-neutral-800 transition-colors hover:border-sky-200 hover:bg-sky-50"
                                >
                                  View listing
                                  <ArrowUpRight size={13} aria-hidden="true" />
                                </a>
                              )}
                              {(active.leadStatus === 'closed' ||
                                active.leadStatus === 'lost') && (
                                <span className="inline-flex h-8 items-center rounded-full bg-stone-100 px-3 text-xs font-medium capitalize text-neutral-600">
                                  Lead: {active.leadStatus}
                                </span>
                              )}
                              {active.status === 'closed' && (
                                <span className="inline-flex h-8 items-center rounded-full bg-stone-100 px-3 text-xs font-medium text-neutral-600">
                                  Closed
                                </span>
                              )}
                              {isAgent && active.status === 'open' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await api.post(
                                        `/inquiries/${active._id}/close`,
                                      );
                                      setActive({ ...active, status: 'closed' });
                                      loadThreads();
                                    } catch (error) {
                                      showToast({
                                        type: 'error',
                                        title: 'Could not close',
                                        description:
                                          error.response?.data?.message ||
                                          error.message,
                                      });
                                    }
                                  }}
                                  className="inline-flex h-8 items-center rounded-full border border-stone-300 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:border-sky-200 hover:bg-sky-50"
                                >
                                  Close thread
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                        {typingState && typingState.threadId === active._id && (
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs text-sky-700">
                            <span className="flex gap-0.5" aria-hidden="true">
                              <span className="size-1 animate-bounce rounded-full bg-sky-500" />
                              <span className="size-1 animate-bounce rounded-full bg-sky-500 [animation-delay:120ms]" />
                              <span className="size-1 animate-bounce rounded-full bg-sky-500 [animation-delay:240ms]" />
                            </span>
                            {isAgent ? 'Buyer is typing…' : 'Agent is typing…'}
                          </span>
                        )}
                      </header>

                      {active.listingId?.stage &&
                        active.listingId.stage !== 'active' && (
                          <p className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 sm:mx-6">
                            Listing is no longer available.
                          </p>
                        )}
                      {(!active.agentId || active.agentId?.deleted) && (
                        <p className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 sm:mx-6">
                          Agent not available.
                        </p>
                      )}

                      <div
                        className={`flex max-h-[32rem] min-h-[16rem] flex-1 flex-col gap-3 overflow-y-auto bg-linear-to-b from-white to-stone-50/50 px-5 py-5 sm:px-6 ${scrollArea}`}
                      >
                        {threadLoading ? (
                          <div className="space-y-3">
                            <div className="pv-shimmer h-12 w-2/3 rounded-2xl" />
                            <div className="pv-shimmer ml-auto h-12 w-1/2 rounded-2xl" />
                          </div>
                        ) : messages.length === 0 ? (
                          <div className="grid flex-1 place-items-center py-8 text-center">
                            <div>
                              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                                <MessageCircle size={20} aria-hidden="true" />
                              </span>
                              <p className="mt-3 text-sm font-medium text-neutral-900">
                                No messages yet
                              </p>
                              <p className="mt-1 text-sm text-neutral-500">
                                Send the first one below.
                              </p>
                            </div>
                          </div>
                        ) : null}
                        {messages.map((message) => {
                          const isMine = message.senderId === user?._id;
                          const canModify =
                            isMine &&
                            !message.deletedAt &&
                            Date.now() -
                              new Date(message.createdAt).getTime() <=
                              5 * 60 * 1000;
                          const iconButton = `inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                            isMine
                              ? 'text-white/75 hover:bg-white/15 hover:text-white'
                              : 'text-neutral-500 hover:bg-stone-100 hover:text-neutral-900'
                          }`;
                          return (
                            <div
                              key={message._id}
                              className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`group max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm sm:max-w-[80%] ${
                                  isMine
                                    ? 'rounded-br-md bg-sky-600 text-white'
                                    : 'rounded-bl-md border border-stone-200 bg-white text-neutral-900'
                                } ${message.deletedAt ? 'opacity-60' : ''}`}
                              >
                                {editingMessageId === message._id ? (
                                  <div className="space-y-2">
                                    <input
                                      value={editText}
                                      onChange={(event) =>
                                        setEditText(event.target.value)
                                      }
                                      maxLength={5000}
                                      aria-label="Edit message"
                                      className="w-full rounded-xl border border-white/40 bg-sky-700/40 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/70"
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          try {
                                            await api.patch(
                                              `/inquiries/${active._id}/messages/${message._id}`,
                                              { body: editText },
                                            );
                                            setEditingMessageId(null);
                                            setEditText('');
                                          } catch (error) {
                                            showToast({
                                              type: 'error',
                                              title: 'Could not edit message',
                                              description:
                                                error.response?.data?.message ||
                                                error.message,
                                            });
                                          }
                                        }}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-sky-700 hover:bg-sky-50"
                                      >
                                        <Check size={13} aria-hidden="true" />
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMessageId(null);
                                          setEditText('');
                                        }}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/40 px-3 text-xs font-medium text-white hover:bg-white/10"
                                      >
                                        <X size={13} aria-hidden="true" />
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <p
                                    className={`whitespace-pre-wrap break-words ${
                                      isMine
                                        ? 'text-white'
                                        : 'text-neutral-800'
                                    }`}
                                  >
                                    {message.deletedAt
                                      ? 'This message was deleted.'
                                      : message.body}
                                  </p>
                                )}
                                {!message.deletedAt && message.editedAt && (
                                  <p
                                    className={`mt-1 text-[10px] italic ${
                                      isMine
                                        ? 'text-white/70'
                                        : 'text-neutral-500'
                                    }`}
                                  >
                                    (edited)
                                  </p>
                                )}
                                {message.attachments?.length > 0 && (
                                  <ul className="mt-2 space-y-1">
                                    {message.attachments.map(
                                      (attachment, index) => (
                                        <li key={index}>
                                          <a
                                            href={attachment.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className={`inline-flex items-center gap-1 text-xs underline ${
                                              isMine
                                                ? 'text-white/85 hover:text-white'
                                                : 'text-neutral-600 hover:text-neutral-900'
                                            }`}
                                          >
                                            <Paperclip
                                              size={12}
                                              aria-hidden="true"
                                            />
                                            {attachment.filename ||
                                              'Attachment'}
                                          </a>
                                        </li>
                                      ),
                                    )}
                                  </ul>
                                )}
                                <div
                                  className={`mt-1.5 flex items-center justify-between gap-3 ${
                                    isMine
                                      ? 'text-white/75'
                                      : 'text-stone-400'
                                  }`}
                                >
                                  <p
                                    className="text-[11px]"
                                    title={new Date(
                                      message.createdAt,
                                    ).toLocaleString()}
                                  >
                                    {relativeTime(message.createdAt)}
                                    {isMine &&
                                      message.readAt &&
                                      ` · Seen ${new Date(
                                        message.readAt,
                                      ).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`}
                                  </p>
                                  <span className="inline-flex items-center gap-1">
                                    {canModify && (
                                      <>
                                        <button
                                          type="button"
                                          title="Edit message"
                                          aria-label="Edit message"
                                          onClick={() => {
                                            setEditingMessageId(message._id);
                                            setEditText(message.body);
                                          }}
                                          className={iconButton}
                                        >
                                          <Pencil
                                            size={13}
                                            aria-hidden="true"
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          title="Delete message"
                                          aria-label="Delete message"
                                          onClick={() =>
                                            setDeleteMessageId(message._id)
                                          }
                                          className={iconButton}
                                        >
                                          <Trash2
                                            size={13}
                                            aria-hidden="true"
                                          />
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      title="Report message"
                                      aria-label="Report message"
                                      onClick={() => {
                                        setReportTargetId(message._id);
                                        setReportOpen(true);
                                      }}
                                      className={iconButton}
                                    >
                                      <Flag size={13} aria-hidden="true" />
                                    </button>
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {isAgent && (
                        <div className="grid gap-5 border-t border-stone-100 p-5 sm:grid-cols-2 sm:p-6">
                          <div>
                            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">
                              <StickyNote size={13} aria-hidden="true" className="text-sky-600" />
                              Private notes
                            </h3>
                            <div className="mt-3 space-y-2">
                              {notes.length === 0 && (
                                <p className="text-xs text-neutral-500">
                                  No notes yet. Notes are only visible to you.
                                </p>
                              )}
                              {notes.map((note) => (
                                <div
                                  key={note._id}
                                  className="group flex items-start gap-2 rounded-xl bg-stone-50 p-2.5 text-xs"
                                >
                                  <p className="min-w-0 flex-1 whitespace-pre-wrap text-neutral-800">
                                    {note.body}
                                  </p>
                                  <button
                                    type="button"
                                    title="Delete note"
                                    aria-label="Delete note"
                                    onClick={() => deleteNote(note._id)}
                                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-stone-200 hover:text-red-600"
                                  >
                                    <Trash2 size={13} aria-hidden="true" />
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 flex gap-2">
                              <input
                                value={noteBody}
                                onChange={(e) => setNoteBody(e.target.value)}
                                placeholder="Add a note…"
                                aria-label="Add a note"
                                maxLength={5000}
                                className="h-9 min-w-0 flex-1 rounded-full border border-stone-300 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                              />
                              <button
                                type="button"
                                onClick={addNote}
                                disabled={!noteBody.trim()}
                                className="rounded-full bg-sky-600 px-3.5 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                          <div>
                            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">
                              <Bell size={13} aria-hidden="true" className="text-sky-600" />
                              Reminders
                            </h3>
                            <div className="mt-3 space-y-2">
                              {reminders.length === 0 && (
                                <p className="text-xs text-neutral-500">
                                  No reminders for this conversation.
                                </p>
                              )}
                              {reminders.map((r) => (
                                <div
                                  key={r._id}
                                  className="flex items-start gap-2 rounded-xl bg-stone-50 p-2.5 text-xs"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="text-neutral-800">
                                      {new Date(
                                        r.remindAt,
                                      ).toLocaleString()}
                                    </p>
                                    {r.note && (
                                      <p className="mt-0.5 text-neutral-500">
                                        {r.note}
                                      </p>
                                    )}
                                    <p className="mt-0.5 text-[10px] capitalize text-neutral-400">
                                      {r.status}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    title="Cancel reminder"
                                    aria-label="Cancel reminder"
                                    onClick={() => cancelReminder(r._id)}
                                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-stone-200 hover:text-red-600"
                                  >
                                    <X size={13} aria-hidden="true" />
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 space-y-2">
                              <input
                                type="datetime-local"
                                value={reminderAt}
                                onChange={(e) =>
                                  setReminderAt(e.target.value)
                                }
                                aria-label="Reminder date and time"
                                className="h-9 w-full rounded-xl border border-stone-300 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                              />
                              <div className="flex gap-2">
                                <input
                                  value={reminderNote}
                                  onChange={(e) =>
                                    setReminderNote(e.target.value)
                                  }
                                  placeholder="Reminder note (optional)"
                                  aria-label="Reminder note"
                                  maxLength={1000}
                                  className="h-9 min-w-0 flex-1 rounded-full border border-stone-300 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                                />
                                <button
                                  type="button"
                                  onClick={addReminder}
                                  disabled={!reminderAt}
                                  className="rounded-full bg-sky-600 px-3.5 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                                >
                                  Add
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="border-t border-stone-100 bg-stone-50/60 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-2 shadow-sm focus-within:border-sky-300 focus-within:ring-2 focus-within:ring-sky-100 sm:flex-nowrap">
                          <input
                            value={reply}
                            onChange={(event) => setReply(event.target.value)}
                            onKeyDown={() => {
                              if (!active) return;
                              if (!reply.trim()) return;
                              const now = Date.now();
                              if (now - lastTypingSentRef.current < 2000)
                                return;
                              lastTypingSentRef.current = now;
                              api
                                .post(`/inquiries/${active._id}/typing`)
                                .catch(() => {});
                            }}
                            placeholder="Write a reply…"
                            aria-label="Reply"
                            maxLength={5000}
                            className="h-10 min-w-0 flex-1 rounded-xl border-0 bg-transparent px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                          />
                          <label
                            title="Attach files"
                            className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-sky-50 hover:text-sky-700 focus-within:ring-2 focus-within:ring-sky-500"
                          >
                            <Paperclip size={17} aria-hidden="true" />
                            <span className="sr-only">Attach files</span>
                            <input
                              type="file"
                              multiple
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              onChange={(event) =>
                                setAttachments(
                                  Array.from(event.target.files || []).slice(
                                    0,
                                    3,
                                  ),
                                )
                              }
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={sendReply}
                            disabled={
                              sending ||
                              (!reply.trim() && attachments.length === 0)
                            }
                            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-50"
                          >
                            {sending ? 'Sending…' : 'Send'}
                            {!sending && <Send size={14} aria-hidden="true" />}
                          </button>
                        </div>
                        {attachments.length > 0 && (
                          <p className="mt-2 flex flex-wrap items-center gap-1.5 px-1 text-xs text-neutral-500">
                            <Paperclip size={12} aria-hidden="true" />
                            {attachments.map((f) => f.name).join(', ')}
                            <button
                              type="button"
                              onClick={() => setAttachments([])}
                              className="font-medium text-neutral-600 underline hover:text-neutral-900"
                            >
                              Clear
                            </button>
                          </p>
                        )}
                        {activeOtherReadAt && (
                          <p className="mt-2 px-1 text-[11px] text-neutral-500">
                            {isAgent ? 'Buyer' : 'Agent'} last read:{' '}
                            {new Date(activeOtherReadAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </main>
      {deleteMessageId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm space-y-4 overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl max-h-[90vh] sm:p-6"
          >
            <h2 className="font-serif text-xl font-semibold text-neutral-900">
              Delete message?
            </h2>
            <p className="text-sm text-neutral-500">
              This message will be replaced with "This message was deleted."
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteMessageId(null)}
                className="rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.delete(
                      `/inquiries/${active._id}/messages/${deleteMessageId}`,
                    );
                    setDeleteMessageId(null);
                  } catch (error) {
                    showToast({
                      type: 'error',
                      title: 'Could not delete message',
                      description:
                        error.response?.data?.message || error.message,
                    });
                    setDeleteMessageId(null);
                  }
                }}
                className="rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
              >
                Delete
              </button>
            </div>
          </section>
        </div>
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="message"
        targetId={reportTargetId}
        onReported={() => {}}
      />
      <Footer />
    </div>
  );
}
