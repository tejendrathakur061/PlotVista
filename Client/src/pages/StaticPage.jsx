import { Link } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

const pages = {
  about: {
    eyebrow: 'Company',
    title: 'About PlotVista',
    intro: 'PlotVista helps buyers and sellers find, list, and close properties with confidence.',
    body: [
      'We believe finding a home should be simple, transparent, and human. PlotVista connects verified advisors with serious buyers across cities.',
      'Our platform brings listings, messages, offers, and appointments into one place so you can focus on the decision, not the paperwork.',
    ],
  },
  careers: {
    eyebrow: 'Company',
    title: 'Careers',
    intro: 'Join a small team building a better way to buy and sell homes.',
    body: [
      'We are hiring engineers, designers, and market specialists who care about craft and clarity.',
      'Send your resume to careers@plotvista.com and tell us which role fits you best.',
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
  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">{page.eyebrow}</p>
        <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">{page.title}</h1>
        <p className="mt-4 text-sm text-neutral-500">{page.intro}</p>
        <div className="mt-8 space-y-4 text-sm leading-7 text-neutral-700">
          {page.body.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
        <Link to="/" className="mt-10 inline-flex h-11 items-center rounded-full border border-neutral-300 px-6 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50">
          Back to home
        </Link>
      </main>
      <Footer />
    </div>
  );
}