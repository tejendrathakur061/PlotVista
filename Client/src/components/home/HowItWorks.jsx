import { Search, MessageCircle, Key, Upload, Users, BadgeCheck } from 'lucide-react';

const buyerSteps = [
  { icon: Search, title: 'Search', text: 'Filter by city, budget, type, and more to find the right property.' },
  { icon: MessageCircle, title: 'Connect', text: 'Message verified advisors and schedule viewings directly.' },
  { icon: Key, title: 'Move in', text: 'Close the deal securely and get the keys to your new property.' },
];

const sellerSteps = [
  { icon: Upload, title: 'List', text: 'Add photos and details in minutes with our guided wizard.' },
  { icon: Users, title: 'Reach buyers', text: 'Your listing goes live to thousands of active buyers.' },
  { icon: BadgeCheck, title: 'Close', text: 'Review offers, negotiate, and close with confidence.' },
];

function StepList({ title, eyebrow, steps, accent }) {
  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-3">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] ${
            accent === 'seller'
              ? 'bg-amber-50 text-amber-700'
              : 'bg-sky-50 text-sky-700'
          }`}
        >
          {eyebrow}
        </span>
      </div>
      <h3 className="mt-3 font-serif text-2xl font-semibold text-neutral-900">{title}</h3>
      <ol className="mt-7 space-y-5">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="flex gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <Icon size={21} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-600 px-1.5 text-[10px] font-bold text-white">
                    0{index + 1}
                  </span>
                  <p className="text-sm font-semibold text-neutral-900">{step.title}</p>
                </div>
                <p className="mt-1 text-sm leading-6 text-neutral-500">{step.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function HowItWorks() {
  return (
    <section className="border-y border-stone-200 bg-stone-50">
      <div className="mx-auto w-full max-w-[1440px] px-6 py-14 sm:px-8 lg:px-12">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">How it works</p>
          <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
            Simple from search to keys
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-neutral-500">
            Whether you are buying or selling, PlotVista keeps every step clear and connected.
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <StepList eyebrow="Buyers" title="Find your next property" steps={buyerSteps} accent="buyer" />
          <StepList eyebrow="Sellers" title="List and sell with ease" steps={sellerSteps} accent="seller" />
        </div>
      </div>
    </section>
  );
}
