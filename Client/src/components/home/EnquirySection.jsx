import { useState } from 'react';
import { Mail, MapPin, Phone, Send, User } from 'lucide-react';
import { useSiteContent } from '@/components/SiteContentProvider';
import api from '@/lib/api';

export default function EnquirySection() {
  const { getContent } = useSiteContent();
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const phone = getContent('contact_phone', '+91 98765 43210');
  const email = getContent('contact_email', 'hello@plotvista.com');
  const address = getContent(
    'contact_address',
    'PlotVista, Jaipur, Rajasthan, India',
  );

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    setSent(false);
    try {
      await api.post('/enquiries', {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        message: form.message.trim() || undefined,
        source: 'home',
      });
      setForm({ name: '', email: '', phone: '', message: '' });
      setSent(true);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Could not send your enquiry. Please try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const inputClass =
    'h-11 w-full rounded-xl border border-stone-300 bg-white pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100';
  const iconClass =
    'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sky-600';

  return (
    <section
      aria-label="Property enquiry"
      className="border-y border-stone-200 bg-linear-to-br from-sky-50 via-white to-white pt-10 pb-8 sm:pt-12"
    >
      <div className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="font-serif text-2xl font-semibold text-neutral-900 sm:text-3xl">
            {getContent('home_enquiry_title', 'Looking for the right property?')}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-neutral-500">
            {getContent(
              'home_enquiry_subtitle',
              'Get in touch with the PlotVista team right now and explore the finest residential and commercial property options with professional guidance.',
            )}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-7 max-w-4xl rounded-2xl border border-stone-200 bg-white/80 p-4 shadow-sm backdrop-blur-sm sm:p-6"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="relative block min-w-0">
              <span className="sr-only">Your name</span>
              <User size={15} aria-hidden="true" className={iconClass} />
              <input
                required
                value={form.name}
                onChange={update('name')}
                placeholder="Your Name"
                autoComplete="name"
                className={inputClass}
              />
            </label>
            <label className="relative block min-w-0">
              <span className="sr-only">Your email</span>
              <Mail size={15} aria-hidden="true" className={iconClass} />
              <input
                required
                type="email"
                value={form.email}
                onChange={update('email')}
                placeholder="Your Email"
                autoComplete="email"
                className={inputClass}
              />
            </label>
            <label className="relative block min-w-0">
              <span className="sr-only">Your phone</span>
              <Phone size={15} aria-hidden="true" className={iconClass} />
              <input
                required
                type="tel"
                value={form.phone}
                onChange={update('phone')}
                placeholder="Your Phone"
                autoComplete="tel"
                inputMode="tel"
                className={inputClass}
              />
            </label>
          </div>

          <label className="mt-3 block min-w-0">
            <span className="sr-only">Your message</span>
            <textarea
              value={form.message}
              onChange={update('message')}
              placeholder="Tell us what you are looking for (optional)"
              rows={2}
              maxLength={2000}
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm leading-6 text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
          </label>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="submit"
              disabled={sending}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-sky-600 px-8 text-sm font-medium text-white transition-colors hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-300 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send size={15} aria-hidden="true" />
              {sending ? 'Sending…' : 'Enquire Now'}
            </button>
            {sent && (
              <p
                role="status"
                className="rounded-full bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700"
              >
                Thanks! Our team will contact you soon.
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-2 text-center text-xs text-red-600">
              {error}
            </p>
          )}
        </form>

        <ul className="mx-auto mt-8 grid max-w-4xl gap-5 text-center sm:grid-cols-3">
          <li>
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-neutral-900">
              <Phone size={15} aria-hidden="true" className="text-sky-600" />
              Call Us
            </p>
            <a
              href={`tel:${phone.replace(/[^\d+]/g, '')}`}
              className="mt-1.5 block text-sm text-neutral-600 transition-colors hover:text-sky-700"
            >
              {phone}
            </a>
          </li>
          <li>
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-neutral-900">
              <Mail size={15} aria-hidden="true" className="text-sky-600" />
              Email Us
            </p>
            <a
              href={`mailto:${email}`}
              className="mt-1.5 block break-all text-sm text-neutral-600 transition-colors hover:text-sky-700"
            >
              {email}
            </a>
          </li>
          <li>
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-neutral-900">
              <MapPin size={15} aria-hidden="true" className="text-sky-600" />
              Visit Us
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-6 text-neutral-600">
              {address}
            </p>
          </li>
        </ul>
      </div>
    </section>
  );
}
