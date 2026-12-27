import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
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

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-24 pt-28 sm:px-6 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">
          Messages
        </h1>
        {loading && (
          <p className="mt-6 text-sm text-neutral-500">Loading…</p>
        )}
        {!loading && threads.length === 0 ? (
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
        ) : (
          <>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === 'all'
                ? 'bg-sky-600 text-white'
                : 'border border-neutral-300 text-neutral-700'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === 'unread'
                ? 'bg-sky-600 text-white'
                : 'border border-neutral-300 text-neutral-700'
            }`}
          >
            Unread
          </button>
          <button
            type="button"
            onClick={() => setFilter('closed')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === 'closed'
                ? 'bg-sky-600 text-white'
                : 'border border-neutral-300 text-neutral-700'
            }`}
          >
            Closed
          </button>
        </div>
        {isAgent && (
          <div className="mt-3 flex flex-wrap items-center gap-2 overflow-x-auto pb-1">
            <select
              multiple
              value={leadStatuses}
              onChange={(e) =>
                setLeadStatuses(
                  Array.from(e.target.selectedOptions).map((o) => o.value),
                )
              }
              className="min-w-0 rounded border border-neutral-300 px-2 py-1 text-xs"
            >
              {['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'].map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
            <select
              value={listingId}
              onChange={(e) => setListingId(e.target.value)}
              className="rounded border border-neutral-300 px-2 py-1 text-xs"
            >
              <option value="">All listings</option>
              {listingOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-xs text-neutral-700">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
              />
              Unread only
            </label>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search buyer…"
              className="rounded border border-neutral-300 px-2 py-1 text-xs"
            />
          </div>
        )}
        <div className="mt-6 grid gap-6 lg:grid-cols-[20rem_1fr]">
          <ul className="space-y-2">
            {(filter === 'unread'
              ? threads.filter((t) => t.unreadCount > 0)
              : filter === 'closed'
                ? threads.filter((t) => t.status === 'closed')
                : threads.filter((t) => t.status !== 'closed')
            ).map((thread) => (
              <li key={thread._id}>
                <button
                  type="button"
                  onClick={() => openThread(thread)}
                  className={`flex w-full gap-3 rounded-xl border px-3 py-3 text-left text-sm transition-colors ${
                    active?._id === thread._id
                      ? 'border-sky-600 bg-sky-50'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  <img
                    src={
                      thread.listingId?.coverPhotoUrl ||
                      thread.listingId?.photos?.[0]?.thumbnailUrl ||
                      thread.listingId?.photos?.[0]?.cardUrl ||
                      thread.listingId?.photos?.[0]?.url
                    }
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-neutral-900">
                        {thread.listingId?.title || 'Listing'}
                        {user?.role === 'seller' || user?.role === 'admin'
                          ? ` · ${thread.buyerId?.name || 'Buyer'}`
                          : ''}
                      </span>
                      {thread.unreadCount > 0 && (
                        <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                          {thread.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-neutral-600">
                      {thread.agentId?.name || 'Agent'}
                    </p>
                    <p className="truncate text-xs text-neutral-500">
                      {thread.lastMessagePreview}
                    </p>
                    <p className="mt-0.5 text-[10px] text-neutral-500" title={new Date(thread.lastMessageAt).toLocaleString()}>
                      {relativeTime(thread.lastMessageAt)}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          <section className="rounded-2xl border border-neutral-200 p-4">
            {!active ? (
              <p className="text-sm text-neutral-500">
                Select a conversation to view messages.
              </p>
            ) : (
              <>
                <h2 className="font-medium text-neutral-900">
                  {active.listingId?.title || 'Listing'}
                </h2>
                {active.listingId?.stage && active.listingId.stage !== 'active' && (
                  <p className="mt-2 rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-700">
                    Listing is no longer available.
                  </p>
                )}
                {active.listingId?.stage === 'active' && (
                  <a
                    href={`/listings/${active.listingId?._id || active.listingId}`}
                    className="mt-2 inline-block text-xs text-neutral-600 underline"
                  >
                    View listing
                  </a>
                )}
                {(!active.agentId || active.agentId?.deleted) && (
                  <p className="mt-2 rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-700">
                    Agent not available.
                  </p>
                )}
                {active.status === 'closed' && (
                  <p className="mt-2 rounded-lg bg-neutral-100 px-3 py-2 text-xs text-neutral-700">
                    This lead is closed.
                  </p>
                )}
                {threadLoading ? (
                  <p className="mt-3 text-sm text-neutral-500">Loading messages…</p>
                ) : messages.length === 0 ? (
                  <p className="mt-3 text-sm text-neutral-500">No messages yet.</p>
                ) : null}
                <div className="mt-3 flex max-h-[28rem] flex-col gap-3 overflow-y-auto rounded-xl bg-neutral-50/50 p-3">
                  {messages.map((message) => {
                    const isMine = message.senderId === user?._id;
                    return (
                    <div
                      key={message._id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`group max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          isMine
                            ? 'bg-sky-600 text-white'
                            : 'bg-white text-neutral-900 border border-neutral-200'
                        } ${message.deletedAt ? 'opacity-60' : ''}`}
                      >
                      {editingMessageId === message._id ? (
                        <div className="space-y-2">
                          <input
                            value={editText}
                            onChange={(event) => setEditText(event.target.value)}
                            maxLength={5000}
                            className="w-full rounded-full border border-neutral-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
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
                                      error.response?.data?.message || error.message,
                                  });
                                }
                              }}
                              className="rounded-full bg-sky-600 px-3 py-1 text-xs font-medium text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessageId(null);
                                setEditText('');
                              }}
                              className="rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className={`whitespace-pre-wrap ${isMine ? 'text-white' : 'text-neutral-800'}`}>
                          {message.deletedAt
                            ? 'This message was deleted.'
                            : message.body}
                        </p>
                      )}
                      {!message.deletedAt && message.editedAt && (
                        <p className={`mt-1 text-[10px] italic ${isMine ? 'text-white/60' : 'text-neutral-500'}`}>
                          (edited)
                        </p>
                      )}
                      {message.attachments?.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {message.attachments.map((attachment, index) => (
                            <li key={index}>
                              <a
                                href={attachment.url}
                                target="_blank"
                                rel="noreferrer"
                                className={`text-xs underline ${isMine ? 'text-white/80' : 'text-neutral-600'}`}
                              >
                                {attachment.filename || 'Attachment'}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p
                          className={`text-[11px] ${isMine ? 'text-white/60' : 'text-neutral-500'}`}
                          title={new Date(message.createdAt).toLocaleString()}
                        >
                          {relativeTime(message.createdAt)}
                          {message.senderId === user?._id && message.readAt &&
                            ` · Seen at ${new Date(message.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                        </p>
                        {message.senderId === user?._id && !message.deletedAt &&
                          Date.now() - new Date(message.createdAt).getTime() <=
                            5 * 60 * 1000 && (
                            <span className="inline-flex gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMessageId(message._id);
                                  setEditText(message.body);
                                }}
                                className="text-[11px] text-neutral-500 hover:text-neutral-700"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteMessageId(message._id)}
                                className="text-[11px] text-neutral-500 hover:text-neutral-700"
                              >
                                Delete
                              </button>
                            </span>
                          )}
                        <button
                          type="button"
                          onClick={() => {
                            setReportTargetId(message._id);
                            setReportOpen(true);
                          }}
                          className="text-[11px] text-neutral-500 hover:text-neutral-700"
                        >
                          Report
                        </button>
                      </div>
                    </div>
                    </div>
                  );
                })}
                </div>
                {isAgent && (
                  <div className="mt-4 space-y-4 rounded-xl border border-neutral-200 p-3">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-700">
                        Notes
                      </h3>
                      <div className="mt-2 space-y-2">
                        {notes.map((note) => (
                          <div key={note._id} className="rounded-lg bg-neutral-50 p-2 text-xs">
                            <p className="whitespace-pre-wrap text-neutral-800">{note.body}</p>
                            <div className="mt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => deleteNote(note._id)}
                                className="text-[10px] text-neutral-500 hover:text-neutral-700"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <input
                          value={noteBody}
                          onChange={(e) => setNoteBody(e.target.value)}
                          placeholder="Add a note…"
                          maxLength={5000}
                          className="flex-1 rounded-full border border-neutral-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-neutral-900"
                        />
                        <button
                          type="button"
                          onClick={addNote}
                          disabled={!noteBody.trim()}
                          className="rounded-full bg-sky-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-700">
                        Reminders
                      </h3>
                      <div className="mt-2 space-y-2">
                        {reminders.map((r) => (
                          <div key={r._id} className="flex items-center justify-between rounded-lg bg-neutral-50 p-2 text-xs">
                            <div>
                              <p className="text-neutral-800">
                                {new Date(r.remindAt).toLocaleString()}
                              </p>
                              {r.note && (
                                <p className="text-neutral-500">{r.note}</p>
                              )}
                              <p className="text-[10px] text-neutral-500">{r.status}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => cancelReminder(r._id)}
                              className="text-[10px] text-neutral-500 hover:text-neutral-700"
                            >
                              Cancel
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="mt-2 space-y-2">
                        <input
                          type="datetime-local"
                          value={reminderAt}
                          onChange={(e) => setReminderAt(e.target.value)}
                          className="w-full rounded-full border border-neutral-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-neutral-900"
                        />
                        <input
                          value={reminderNote}
                          onChange={(e) => setReminderNote(e.target.value)}
                          placeholder="Reminder note (optional)"
                          maxLength={1000}
                          className="w-full rounded-full border border-neutral-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-neutral-900"
                        />
                        <button
                          type="button"
                          onClick={addReminder}
                          disabled={!reminderAt}
                          className="rounded-full bg-sky-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                        >
                          Add reminder
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {(user?.role === 'seller' || user?.role === 'admin') && active.status === 'open' && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.post(`/inquiries/${active._id}/close`);
                        setActive({ ...active, status: 'closed' });
                        loadThreads();
                      } catch (error) {
                        showToast({
                          type: 'error',
                          title: 'Could not close',
                          description: error.response?.data?.message || error.message,
                        });
                      }
                    }}
                    className="mb-2 rounded-full border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Close thread
                  </button>
                )}
                {typingState && active && typingState.threadId === active._id && (
                  <p className="mt-2 text-xs italic text-neutral-500">
                    {user?.role === 'seller' || user?.role === 'admin'
                      ? 'Buyer is typing...'
                      : 'Agent is typing...'}
                  </p>
                )}
                <div className="mt-4 space-y-2">
                  <div className="flex gap-2">
                    <input
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      onKeyDown={() => {
                        if (!active || active.status !== 'open') return;
                        if (!reply.trim()) return;
                        const now = Date.now();
                        if (now - lastTypingSentRef.current < 2000) return;
                        lastTypingSentRef.current = now;
                        api.post(`/inquiries/${active._id}/typing`).catch(() => {});
                      }}
                      placeholder="Reply…"
                      maxLength={5000}
                      disabled={active.status === 'closed' || !active.agentId || active.agentId?.deleted}
                      className="flex-1 rounded-full border border-neutral-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900 disabled:opacity-50"
                    />
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(event) =>
                        setAttachments(Array.from(event.target.files || []).slice(0, 3))
                      }
                      className="text-xs text-neutral-600"
                    />
                    <button
                      type="button"
                      onClick={sendReply}
                      disabled={sending || (!reply.trim() && attachments.length === 0)}
                      className="rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    >
                      {sending ? 'Sending…' : 'Send'}
                    </button>
                  </div>
                  {attachments.length > 0 && (
                    <p className="text-[11px] text-neutral-500">
                      {attachments.length} file(s) selected
                    </p>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-neutral-500">
                  {active.buyerLastReadAt &&
                    `Buyer last read: ${new Date(active.buyerLastReadAt).toLocaleString()}`}
                  {active.agentLastReadAt &&
                    ` · Agent last read: ${new Date(active.agentLastReadAt).toLocaleString()}`}
                </p>
              </>
            )}
          </section>
        </div>
          </>
        )}
      </main>
      {deleteMessageId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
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
                className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700"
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
                className="rounded-full bg-sky-600 px-4 py-2 text-sm font-medium text-white"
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
