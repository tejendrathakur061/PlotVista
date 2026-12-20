import { GitCompare } from 'lucide-react';
import { useComparison } from '@/hooks/useComparison';

export default function CompareButton({ listingId, stage, className = '' }) {
  const { items, add, remove, isFull } = useComparison();
  if (stage && stage !== 'active') return null;

  const id = String(listingId);
  const checked = items.includes(id);
  const disabled = !checked && isFull;

  const onClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    if (checked) remove(id);
    else add(id);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? 'Comparison full (4/4)' : checked ? 'Remove from comparison' : 'Add to comparison'}
      aria-pressed={checked}
      aria-label={checked ? 'Remove from comparison' : 'Add to comparison'}
      className={`absolute grid size-9 place-items-center rounded-full border border-neutral-200 bg-white/95 text-neutral-900 shadow-sm backdrop-blur transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <GitCompare size={16} aria-hidden="true" className={checked ? 'text-neutral-900' : 'text-neutral-500'} />
      {checked && (
        <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-sky-600 text-[9px] font-bold text-white">
          ✓
        </span>
      )}
    </button>
  );
}
