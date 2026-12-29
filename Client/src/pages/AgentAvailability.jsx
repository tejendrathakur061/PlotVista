import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';
import EmptyState from '@/components/shared/EmptyState';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIMEZONES = ['Asia/Kolkata', 'UTC', 'America/New_York', 'Europe/London'];

export default function AgentAvailability() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [tab, setTab] = useState('recurring');
  const [items, setItems] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    type: 'recurring',
    dayOfWeek: 1,
    date: '',
    startTime: '09:00',
    endTime: '17:00',
    timezone: user?.timezone || 'Asia/Kolkata',
    allDay: false,
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/agent/availability');
      setItems(data.availability || []);
    } catch (e) {
      showToast({ type: 'error', title: 'Could not load availability', description: e.response?.data?.message || e.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'seller' || user?.role === 'admin') load();
  }, [user?.role]);

  const save = async () => {
    try {
      const payload = { type: tab === 'blackout' ? 'blackout' : tab === 'specific' ? 'specific' : 'recurring' };
      if (payload.type === 'recurring') {
        payload.dayOfWeek = Number(form.dayOfWeek);
        payload.startTime = form.startTime;
        payload.endTime = form.endTime;
        payload.timezone = form.timezone;
      } else if (payload.type === 'specific') {
        payload.date = form.date;
        payload.startTime = form.startTime;
        payload.endTime = form.endTime;
        payload.timezone = form.timezone;
      } else {
        payload.date = form.date;
        payload.allDay = form.allDay;
        if (!form.allDay) {
          payload.startTime = form.startTime;
          payload.endTime = form.endTime;
        }
      }
      await api.post('/agent/availability', payload);
      showToast({ type: 'success', title: 'Saved' });
      await load();
    } catch (e) {
      showToast({ type: 'error', title: 'Save failed', description: e.response?.data?.message || e.message });
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/agent/availability/${id}`);
      await load();
    } catch (e) {
      showToast({ type: 'error', title: 'Delete failed', description: e.response?.data?.message || e.message });
    }
  };

  const preview = async () => {
    try {
      const from = new Date().toISOString().slice(0, 10);
      const to = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      const { data } = await api.get(`/agent/${user.id}/available-slots?from=${from}&to=${to}`);
      setSlots(data.slots || []);
    } catch (e) {
      showToast({ type: 'error', title: 'Preview failed', description: e.response?.data?.message || e.message });
    }
  };

  const filtered = items.filter((i) => {
    if (tab === 'recurring') return i.type === 'recurring';
    if (tab === 'specific') return i.type === 'specific';
    return i.type === 'blackout';
  });

  if (user?.role !== 'seller' && user?.role !== 'admin') {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex flex-1 flex-col pb-24 pt-28">
        <div className="mx-auto w-full max-w-4xl">
          <BackButton to="/" label="Back" className="mb-6" />
          <EmptyState
            title="Agent access required"
            description="This page is only for agent accounts. Sign in as an agent to set your viewing hours."
            actionLabel="Back to home"
            actionTo="/"
          />
                </div>
      </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex flex-1 flex-col pb-24 pt-28">
        <div className="mx-auto w-full max-w-4xl">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">Availability</h1>
        <div className="mt-6 flex gap-2">
          {['recurring', 'specific', 'blackout'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 text-sm ${tab === t ? 'bg-sky-600 text-white' : 'bg-neutral-100 text-neutral-700'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <section className="mt-6 rounded-2xl border border-neutral-200 p-4">
          {tab === 'recurring' && (
            <div className="grid gap-3 sm:grid-cols-4">
              <select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })} className="rounded border px-2 py-1">
                {DAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
              <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="rounded border px-2 py-1" />
              <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="rounded border px-2 py-1" />
              <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="rounded border px-2 py-1">
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
          )}
          {tab === 'specific' && (
            <div className="grid gap-3 sm:grid-cols-4">
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="rounded border px-2 py-1" />
              <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="rounded border px-2 py-1" />
              <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="rounded border px-2 py-1" />
              <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="rounded border px-2 py-1">
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
          )}
          {tab === 'blackout' && (
            <div className="grid gap-3 sm:grid-cols-3">
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="rounded border px-2 py-1" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.allDay} onChange={(e) => setForm({ ...form, allDay: e.target.checked })} />
                All day
              </label>
              {!form.allDay && (
                <>
                  <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="rounded border px-2 py-1" />
                  <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="rounded border px-2 py-1" />
                </>
              )}
            </div>
          )}
          <button onClick={save} className="mt-4 rounded-full bg-sky-600 px-4 py-1.5 text-sm text-white">Save</button>
        </section>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">Entries</h2>
          {loading && <p className="mt-2 text-sm text-neutral-500">Loading…</p>}
          {!loading && filtered.length === 0 && (
            <p className="mt-3 text-sm text-neutral-500">
              No {tab} entries yet. Add one above to set your viewing hours.
            </p>
          )}
          <ul className="mt-3 space-y-2">
            {filtered.map((i) => (
              <li key={i._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3 text-sm">
                <span className="break-words">
                  {i.type === 'recurring' && `${DAYS[i.dayOfWeek]} ${i.startTime}-${i.endTime} (${i.timezone})`}
                  {i.type === 'specific' && `${i.date?.slice(0, 10)} ${i.startTime}-${i.endTime}`}
                  {i.type === 'blackout' && `${i.date?.slice(0, 10)} ${i.allDay ? 'all day' : `${i.startTime}-${i.endTime}`}`}
                </span>
                <button onClick={() => remove(i._id)} className="shrink-0 text-red-600">Delete</button>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <button onClick={preview} className="rounded-full bg-neutral-100 px-4 py-1.5 text-sm">Preview next 7 days</button>
          <p className="mt-2 text-sm text-neutral-500">{slots.length} slots</p>
          <ul className="mt-2 max-h-40 overflow-auto text-xs">
            {slots.slice(0, 20).map((s) => <li key={s}>{new Date(s).toLocaleString()}</li>)}
          </ul>
        </section>
              </div>
      </main>
      <Footer />
    </div>
  );
}

