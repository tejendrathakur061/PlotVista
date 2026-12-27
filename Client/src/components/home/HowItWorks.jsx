import { Search, MessageCircle, Key, Upload, Users, BadgeCheck } from 'lucide-react';

const buyerSteps = [
  { icon: Search, title: 'Search', text: 'Filter by city, budget, type, and more to find the right home.' },
  { icon: MessageCircle, title: 'Connect', text: 'Message verified advisors and schedule viewings directly.' },
  { icon: Key, title: 'Move in', text: 'Close the deal securely and get the keys to your new home.' },
];

const sellerSteps = [
  { icon: Upload, title: 'List', text: 'Add photos and details in minutes with our guided wizard.' },
  { icon: Users, title: 'Reach buyers', text: 'Your listing goes live to thousands of active buyers.' },
  { icon: BadgeCheck, title: 'Close', text: 'Review offers, negotiate, and close with confidence.' },
];

function StepList({ title, eyebrow, steps }) {
  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">{eyebrow}</p>
      <h3 className="mt-2 font-serif text-2xl font-semibold text-neutral-900">{title}</h3>
      <ol className="mt-8 space-y-6">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="flex gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white">
                <Icon size={20} aria-hidden="true" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-600 px-1.5 text-[10px] font-bold text-white">0{index + 1}</span>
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
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20 lg:px-10">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">How it works</p>
        <h2 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
          Simple from search to keys
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-neutral-500">
          Whether you are buying or selling, PlotVista keeps every step clear and connected.
        </p>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <StepList eyebrow="Buyers" title="Find your next home" steps={buyerSteps} />
        <StepList eyebrow="Sellers" title="List and sell with ease" steps={sellerSteps} />
      </div>
    </section>
  );
}