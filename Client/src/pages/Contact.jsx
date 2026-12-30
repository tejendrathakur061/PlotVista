import { useState } from 'react';
import { Link } from 'react-router';
import {
  Clock,
  LifeBuoy,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';

const CONTACT = [
  {
    icon: Mail,
    title: 'Email us',
    text: 'support@plotvista.com',
    sub: 'We reply within one business day.',
  },
  {
    icon: Phone,
    title: 'Call us',
    text: '+91 80 4567 8900',
    sub: 'Mon–Fri, 9am–6pm IST.',
  },
  {
    icon: MapPin,
    title: 'Visit us',
    text: 'PlotVista, 12 Residency Road, Bangalore, India',
    sub: 'By appointment only.',
  },
  {
    icon: Clock,
    title: 'Office hours',
    text: 'Monday – Friday',
    sub: '9:00 am to 6:00 pm IST.',
  },
];

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [error, setError] = useState('');

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setStatus('sending');
    setError('');
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          message: form.message.trim() || undefined,
          source: 'contact',
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Could not send your message.');
      }
      setStatus('success');
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      setStatus('error');
      setError(err.message || 'Could not send your message.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-20 pt-28 sm:px-8 lg:px-12"
      >
        <div className="mx-auto w-full max-w-[1200px]">
          <BackButton to="/" label="Back to home" className="mb-6" />

          <header className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-sky-100/70 blur-3xl"
            />
            <div className="relative flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-600">
                  <LifeBuoy size={13} aria-hidden="true" className="text-sky-600" />
                  Support
                </p>
                <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
                  Get in touch with PlotVista.
                </h1>
                <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                  Questions about a listing, your account, or selling your property?
                  Send us a message and we will get back to you.
                </p>
              </div>
            </div>
          </header>

          <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
            <div className="space-y-4">
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {CONTACT.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-serif text-lg font-semibold text-neutral-900">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-sm font-medium text-neutral-800">
                          {item.text}
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-500">{item.sub}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h3 className="font-serif text-lg font-semibold text-neutral-900">
                  Need a quick answer?
                </h3>
                <p className="mt-1 text-sm leading-6 text-neutral-500">
                  Many questions are answered in our help center and FAQ.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    to="/faq"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-sky-600 px-4 text-sm font-medium text-white transition-colors hover:bg-sky-700"
                  >
                    <MessageSquare size={15} aria-hidden="true" />
                    Read the FAQ
                  </Link>
                  <Link
                    to="/help"
                    className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                  >
                    Help center
                  </Link>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Send us a message
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-neutral-500">
                Fill in the form and our team will reply as soon as we can.
              </p>

              {status === 'success' ? (
                <div
                  role="status"
                  className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-700"
                >
                  Thanks! Your message has been sent. We will get back to you
                  soon.
                  <button
                    type="button"
                    onClick={() => setStatus('idle')}
                    className="mt-3 inline-flex h-9 items-center rounded-full border border-emerald-300 bg-white px-4 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={submit} className="mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block min-w-0">
                      <span className="mb-1.5 block text-xs font-medium text-neutral-700">
                        Name
                      </span>
                      <input
                        required
                        value={form.name}
                        onChange={update('name')}
                        placeholder="Your name"
                        className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="mb-1.5 block text-xs font-medium text-neutral-700">
                        Email
                      </span>
                      <input
                        required
                        type="email"
                        value={form.email}
                        onChange={update('email')}
                        placeholder="you@example.com"
                        className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
                      />
                    </label>
                  </div>
                  <label className="block min-w-0">
                    <span className="mb-1.5 block text-xs font-medium text-neutral-700">
                      Phone
                    </span>
                    <input
                      required
                      type="tel"
                      inputMode="tel"
                      value={form.phone}
                      onChange={update('phone')}
                      placeholder="Phone number"
                      className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
                    />
                  </label>
                  <label className="block min-w-0">
                    <span className="mb-1.5 block text-xs font-medium text-neutral-700">
                      Message
                    </span>
                    <textarea
                      required
                      rows={5}
                      value={form.message}
                      onChange={update('message')}
                      placeholder="How can we help?"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
                    />
                  </label>

                  {status === 'error' && (
                    <p role="alert" className="text-sm text-red-600">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={status === 'sending'}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60 sm:w-auto"
                  >
                    <Send size={15} aria-hidden="true" />
                    {status === 'sending' ? 'Sending…' : 'Send message'}
                  </button>
                </form>
              )}
            </div>
          </section>

          <section className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <MapPin size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Find us on the map
                </h2>
                <p className="mt-1.5 max-w-lg text-sm leading-6 text-neutral-500">
                  Our office is on Residency Road, Bangalore. Drop by after
                  booking an appointment.
                </p>
              </div>
            </div>
            <div className="flex h-40 w-full max-w-md items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-50 text-sm text-neutral-500 sm:h-44">
              Map coming soon
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
