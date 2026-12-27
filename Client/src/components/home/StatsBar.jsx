import { useEffect, useState } from 'react';
import api from '@/lib/api';

export default function StatsBar({ total: totalProp }) {
  const [total, setTotal] = useState(totalProp ?? null);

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

  return (
    <section className="border-y border-stone-200 bg-stone-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 text-center lg:px-10">
        <p className="font-serif text-3xl font-semibold text-sky-600">
          {total != null ? `${total.toLocaleString()}+` : '—'}
        </p>
        <p className="mt-1 text-sm text-stone-600">Active listings available right now</p>
      </div>
    </section>
  );
}
