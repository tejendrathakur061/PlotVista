import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BadgeCheck, Building2, MapPin } from 'lucide-react';
import api from '@/lib/api';

export default function StatsBar({ total: totalProp }) {
  const [total, setTotal] = useState(totalProp ?? null);
  const [agents, setAgents] = useState(null);

  useEffect(() => {
    if (typeof totalProp === 'number') setTotal(totalProp);
  }, [totalProp]);

  // Fallback fetch only if no total passed in (backwards compat).
  useEffect(() => {
    if (typeof totalProp === 'number') return;
    let active = true;
    api
      .get('/listings/search')
      .then(({ data }) => {
        if (active) setTotal(typeof data?.total === 'number' ? data.total : null);
      })
      .catch(() => {
        if (active) setTotal(null);
      });
    return () => {
      active = false;
    };
  }, [totalProp]);

  useEffect(() => {
    let active = true;
    api
      .get('/agents')
      .then(({ data }) => {
        if (active) setAgents(Array.isArray(data?.agents) ? data.agents : []);
      })
      .catch(() => {
        if (active) setAgents([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const verifiedAgents = agents
    ? agents.filter((a) => a.isVerifiedAgent).length
    : null;
  const cities = agents
    ? new Set(agents.map((a) => a.location).filter(Boolean)).size
    : null;

  const stats = [
    {
      key: 'listings',
      icon: Building2,
      value: total != null ? `${total.toLocaleString()}+` : '—',
      label: 'Active listings right now',
    },
    {
      key: 'agents',
      icon: BadgeCheck,
      value: verifiedAgents != null ? `${verifiedAgents}+` : '—',
      label: 'Verified agents',
    },
    {
      key: 'cities',
      icon: MapPin,
      value: cities != null ? `${cities}+` : '—',
      label: 'Cities covered',
    },
  ];

  return (
    <section aria-label="PlotVista in numbers" className="border-b border-stone-200 bg-stone-50">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-stretch gap-5 px-6 py-8 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 md:flex-1">
          {stats.map(({ key, icon: Icon, value, label }) => (
            <div
              key={key}
              className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-4 shadow-sm sm:px-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-serif text-2xl font-semibold leading-none text-neutral-900">
                  {value}
                </p>
                <p className="mt-1.5 truncate text-xs text-stone-600">{label}</p>
              </div>
            </div>
          ))}
        </div>
        <Link
          to="/search"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700 md:self-auto"
        >
          Browse all listings
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
