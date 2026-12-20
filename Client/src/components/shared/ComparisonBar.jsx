import { Link } from 'react-router';
import { GitCompare, X } from 'lucide-react';
import { useComparison } from '@/hooks/useComparison';

export default function ComparisonBar() {
  const { items, clear } = useComparison();
  if (items.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2">
      <div className="flex items-center gap-3 rounded-full border border-neutral-200 bg-white px-4 py-2 shadow-lg">
        <GitCompare size={16} aria-hidden="true" className="text-neutral-700" />
        <span className="text-sm font-medium text-neutral-900">
          Compare ({items.length})
        </span>
        <Link
          to="/compare"
          className="inline-flex h-8 items-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700"
        >
          View
        </Link>
        <button
          type="button"
          onClick={clear}
          aria-label="Clear comparison"
          className="grid size-8 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
