import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  ChevronDown,
  CreditCard,
  HelpCircle,
  Home,
  LifeBuoy,
  MessageCircle,
  Search,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';

const FAQ_SECTIONS = [
  {
    id: 'getting-started',
    label: 'Getting started',
    icon: Home,
    items: [
      {
        q: 'What is PlotVista?',
        a: 'PlotVista is a real-estate platform. Buyers can search properties, save listings, compare options, message advisors, and send offers. Sellers can list properties, talk to buyers, and manage deals in one place.',
      },
      {
        q: 'Do I need an account to browse listings?',
        a: 'No. Anyone can search listings, view property details, and read the journal. You need an account to save properties, message an advisor, send an offer, or list a property.',
      },
      {
        q: 'How do I create an account?',
        a: 'Open the sign-up page, enter your details, and pick your role: buyer or seller. Then verify your email with the link we send you. After that you can sign in and use your account.',
      },
      {
        q: 'What is the difference between a buyer and a seller account?',
        a: 'A buyer account is for people who search and buy or rent properties. A seller account is for people who list properties. Sellers must pass an agent verification step before they can publish listings.',
      },
    ],
  },
  {
    id: 'buying',
    label: 'Buying & renting',
    icon: Search,
    items: [
      {
        q: 'How do I search for a property?',
        a: 'Use the search bar, or open the search page. You can filter by city or address, buy or rent, property type, price range, area, bedrooms, bathrooms, furnishing, and amenities. Sort results by price, newest, or most viewed.',
      },
      {
        q: 'How do I save a property or compare properties?',
        a: 'Tap the heart on any listing to save it to Saved listings. Tap Compare to add a listing to the compare bar. Open Compare to see saved listings side by side on price, area, and features.',
      },
      {
        q: 'How do I create a saved search?',
        a: 'Set your filters on the search page and save the search. Saved searches appear under Saved searches. You get an email alert when a new matching property is listed or a price changes. You can change these emails in Notification preferences.',
      },
      {
        q: 'How do I contact an advisor about a listing?',
        a: 'Open a listing and start a message to the advisor. Your conversation appears in Messages. You get a notification when the advisor replies.',
      },
      {
        q: 'Can I schedule a viewing?',
        a: 'Yes. From a listing or a conversation you can request an appointment. The advisor can confirm, decline, or suggest a new time. All your visits are listed under Appointments.',
      },
    ],
  },
  {
    id: 'selling',
    label: 'Selling & listing',
    icon: Tag,
    items: [
      {
        q: 'How do I list my property?',
        a: 'Sign in as a seller and open List your property. The guided steps ask for the basics, location, price, details, amenities, and photos. You can save a draft and finish it later.',
      },
      {
        q: 'Why is my listing not live yet?',
        a: 'New and edited listings go to a review queue. An admin checks them for quality and policy rules. When the listing is approved, it goes live and appears in search.',
      },
      {
        q: 'What is seller verification?',
        a: 'Before your first listing goes public, you must verify your identity as an agent. You upload your details in Profile under Seller verification. An admin reviews and approves your request.',
      },
      {
        q: 'How do I handle buyer messages and leads?',
        a: 'Open Messages to see every buyer conversation. Each thread has a lead status you can update, from new to contacted, viewing, negotiating, closed, or lost. You can also add private notes and reminders to a thread.',
      },
      {
        q: 'What happens when a listing is sold or rented?',
        a: 'When a deal is completed, the listing can be marked sold or rented. It then stops showing as active in search, and the listing page shows that it is no longer available.',
      },
    ],
  },
  {
    id: 'offers',
    label: 'Offers & deals',
    icon: CreditCard,
    items: [
      {
        q: 'How do I make an offer?',
        a: 'Sign in as a buyer, open a listing, and send an offer with your price and terms. The advisor can accept, reject, or send a counter offer. You can track every offer under My offers.',
      },
      {
        q: 'What are the offer statuses?',
        a: 'An offer moves through pending, countered, accepted, rejected, withdrawn, or expired. You get a notification each time the status changes. Offers also expire after a set time.',
      },
      {
        q: 'How does a deal work?',
        a: 'When an offer is accepted, a deal starts. Both sides see the deal steps, upload documents, and confirm completion. If something goes wrong, either side can raise a dispute for review.',
      },
      {
        q: 'Can I withdraw my offer?',
        a: 'Yes. You can withdraw an offer while it is still pending. Open the offer and choose withdraw. This action cannot be undone.',
      },
    ],
  },
  {
    id: 'messages',
    label: 'Messages & reviews',
    icon: MessageCircle,
    items: [
      {
        q: 'Can I edit or delete a message?',
        a: 'Yes. For a few minutes after you send a message, you can edit or delete it. A deleted message is replaced with "This message was deleted."',
      },
      {
        q: 'How do I report a message, listing, user, or review?',
        a: 'Open the item and choose Report. Pick a reason and add details. Our moderation team reviews every report and takes action if it breaks the rules.',
      },
      {
        q: 'How do I leave a review?',
        a: 'After you work with an advisor or finish an appointment, you can leave a rating and a short review. Your reviews are listed under My reviews. You can edit or delete your own review for a short time after posting.',
      },
      {
        q: 'What happens after I report something?',
        a: 'A report goes to the moderation queue. An admin marks it reviewed or dismissed. If needed, we remove content or act on the account. We keep a record of each decision.',
      },
    ],
  },
  {
    id: 'account',
    label: 'Account & security',
    icon: ShieldCheck,
    items: [
      {
        q: 'How do I change my profile photo?',
        a: 'Open Profile and choose Change profile photo. You can drag and zoom the crop, then save. The photo shows on your profile and in your messages.',
      },
      {
        q: 'How do I turn off some emails or notifications?',
        a: 'Open Notification preferences from your profile. You can turn email delivery on or off and pick which events send you an email.',
      },
      {
        q: 'How do I secure my account?',
        a: 'Use a strong password that you do not reuse on other sites. In Profile you can view your active sessions and sign out of other devices. Turn on two-factor authentication for extra safety.',
      },
      {
        q: 'I forgot my password. What do I do?',
        a: 'Open the sign-in page and choose Forgot password. We email you a reset link. The link works for a short time, so use it soon.',
      },
      {
        q: 'How do I block another user?',
        a: 'Open their profile and choose Block. When you block someone, they cannot message you or contact you about your listings. You can unblock them at any time.',
      },
    ],
  },
];

const TOTAL_QUESTIONS = FAQ_SECTIONS.reduce((sum, section) => sum + section.items.length, 0);

export default function Faq() {
  const [query, setQuery] = useState('');
  const [activeSection, setActiveSection] = useState('all');
  const [openKey, setOpenKey] = useState('getting-started-0');

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return FAQ_SECTIONS.filter(
      (section) => activeSection === 'all' || section.id === activeSection,
    )
      .map((section) => ({
        ...section,
        items: term
          ? section.items.filter(
              (item) =>
                item.q.toLowerCase().includes(term) ||
                item.a.toLowerCase().includes(term),
            )
          : section.items,
      }))
      .filter((section) => section.items.length > 0);
  }, [query, activeSection]);

  const resultCount = filtered.reduce((sum, section) => sum + section.items.length, 0);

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
                  <HelpCircle size={13} aria-hidden="true" className="text-sky-600" />
                  FAQ
                </p>
                <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
                  Frequently asked questions
                </h1>
                <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                  Answers about searching, listing, offers, deals, messages, and
                  your account.
                </p>
              </div>
              <p className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-medium text-neutral-600">
                {TOTAL_QUESTIONS} answers
              </p>
            </div>

            <div className="relative mt-6">
              <label className="relative block">
                <span className="sr-only">Search questions</span>
                <Search
                  size={17}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sky-600"
                />
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    if (event.target.value.trim()) setActiveSection('all');
                  }}
                  placeholder="Search questions, for example: offer, verify, password…"
                  className="h-12 w-full rounded-full border border-stone-300 bg-white pl-11 pr-11 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-stone-100 hover:text-neutral-900"
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                )}
              </label>
            </div>
          </header>

          <nav
            aria-label="FAQ topics"
            className="mt-6 flex flex-wrap gap-2"
          >
            <button
              type="button"
              onClick={() => setActiveSection('all')}
              className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                activeSection === 'all'
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-stone-200 bg-white text-neutral-700 hover:border-sky-200 hover:bg-sky-50'
              }`}
            >
              All topics
            </button>
            {FAQ_SECTIONS.map((section) => {
              const Icon = section.icon;
              const active = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                    active
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-stone-200 bg-white text-neutral-700 hover:border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  <Icon
                    size={15}
                    aria-hidden="true"
                    className={active ? 'text-white' : 'text-sky-600'}
                  />
                  {section.label}
                </button>
              );
            })}
          </nav>

          {query.trim() && (
            <p className="mt-5 text-sm text-neutral-500" role="status">
              {resultCount}{' '}
              {resultCount === 1 ? 'question matches' : 'questions match'} "
              {query.trim()}".
            </p>
          )}

          {filtered.length === 0 ? (
            <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <Search size={20} aria-hidden="true" />
              </span>
              <h2 className="mt-3 font-serif text-xl font-semibold text-neutral-900">
                No answers found
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
                Try a different word, or ask our team directly.
              </p>
              <Link
                to="/contact"
                className="mt-5 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Contact us
              </Link>
            </div>
          ) : (
            <div className="mt-6 space-y-8">
              {filtered.map((section) => {
                const Icon = section.icon;
                return (
                  <section key={section.id} aria-label={section.label}>
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                        {section.label}
                      </h2>
                    </div>

                    <ul className="mt-4 space-y-3">
                      {section.items.map((item, index) => {
                        const key = `${section.id}-${index}`;
                        const open = openKey === key;
                        return (
                          <li
                            key={item.q}
                            className={`overflow-hidden rounded-2xl border bg-white transition-colors ${
                              open
                                ? 'border-sky-200 shadow-[0_16px_36px_-26px_rgb(2_132_199/0.45)]'
                                : 'border-stone-200 hover:border-sky-200'
                            }`}
                          >
                            <h3>
                              <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={`faq-answer-${key}`}
                                onClick={() => setOpenKey(open ? '' : key)}
                                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6"
                              >
                                <span
                                  className={`text-sm font-medium sm:text-[15px] ${
                                    open ? 'text-sky-700' : 'text-neutral-900'
                                  }`}
                                >
                                  {item.q}
                                </span>
                                <span
                                  className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-all ${
                                    open
                                      ? 'rotate-180 bg-sky-600 text-white'
                                      : 'bg-sky-50 text-sky-600'
                                  }`}
                                >
                                  <ChevronDown size={16} aria-hidden="true" />
                                </span>
                              </button>
                            </h3>
                            {open && (
                              <div
                                id={`faq-answer-${key}`}
                                className="px-5 pb-5 text-sm leading-7 text-neutral-600 sm:px-6"
                              >
                                {item.a}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}

          <section className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <LifeBuoy size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Still need help?
                </h2>
                <p className="mt-1.5 max-w-lg text-sm leading-6 text-neutral-500">
                  Send us your question. Our team will reply as soon as we can.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex h-11 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Contact support
              </Link>
              <Link
                to="/help"
                className="inline-flex h-11 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                Help center
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
