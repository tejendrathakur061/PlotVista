import { Link } from 'react-router';
import { FileText, ShieldCheck } from 'lucide-react';
import Footer from '@/components/layout/Footer';
import BackButton from '@/components/shared/BackButton';

const pages = {
  about: {
    eyebrow: 'Company',
    title: 'About PlotVista',
    intro: 'PlotVista helps buyers and sellers find, list, and close properties with confidence.',
    body: [
      'We believe finding a property should be simple, transparent, and human. PlotVista connects verified advisors with serious buyers across cities.',
      'Our platform brings listings, messages, offers, and appointments into one place so you can focus on the decision, not the paperwork.',
    ],
  },
  contact: {
    eyebrow: 'Support',
    title: 'Contact us',
    intro: 'We are here to help with listings, accounts, and anything in between.',
    body: [
      'Email: support@plotvista.com',
      'Phone: +91 80 4567 8900 (Mon–Fri, 9am–6pm)',
      'Office: PlotVista, 12 Residency Road, Bangalore, India',
    ],
  },
  help: {
    eyebrow: 'Support',
    title: 'Help center',
    intro: 'Answers to the questions we hear most often.',
    body: [
      'How do I list a property? Sign up as a seller, open "Add listing", and follow the guided wizard.',
      'How do I message an advisor? Open any listing and use the message button to start a thread.',
      'How do offers work? Submit an offer on a listing; the advisor can accept, reject, or counter.',
      'How do I save a listing? Tap the heart icon on any listing card to save it to your account.',
    ],
  },
  privacy: {
    eyebrow: 'Legal',
    title: 'Privacy policy',
    intro: 'We respect your privacy and keep your data safe.',
    body: [
      'We collect only the information needed to run the service: account details, saved searches, and listing activity.',
      'We never sell personal data. You can request deletion of your account at any time by contacting support.',
    ],
  },
  terms: {
    eyebrow: 'Legal',
    title: 'Terms of service',
    intro: 'By using PlotVista you agree to these terms.',
    body: [
      'Listings must be accurate and not misleading. Advisors are responsible for the properties they publish.',
      'PlotVista is a marketplace platform and does not take part in transactions between buyers and sellers.',
    ],
  },
  cookies: {
    eyebrow: 'Legal',
    title: 'Cookie policy',
    intro: 'We use cookies to keep you signed in and remember your preferences.',
    body: [
      'Essential cookies are required for the site to work. Analytics cookies are optional and can be disabled in your browser.',
    ],
  },
};

export default function StaticPage({ slug }) {
  const page = pages[slug] || pages.about;
  const isLegal = page.eyebrow === 'Legal';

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
                  {isLegal ? (
                    <ShieldCheck size={13} aria-hidden="true" className="text-sky-600" />
                  ) : (
                    <FileText size={13} aria-hidden="true" className="text-sky-600" />
                  )}
                  {page.eyebrow}
                </p>
                <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
                  {page.title}
                </h1>
                <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
                  {page.intro}
                </p>
              </div>
            </div>
          </header>

          <section className="mt-8 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="space-y-4 text-sm leading-7 text-neutral-700 sm:text-base">
              {page.body.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3 border-t border-neutral-200 pt-6">
              <Link
                to="/contact"
                className="inline-flex h-10 items-center rounded-full bg-sky-600 px-4 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Contact support
              </Link>
              <Link
                to="/faq"
                className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                Read the FAQ
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
