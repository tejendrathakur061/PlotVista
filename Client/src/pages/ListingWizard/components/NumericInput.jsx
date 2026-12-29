import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function NumericInput({
  id,
  label,
  value,
  onChange,
  step = 'any',
  disabled = false,
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium text-neutral-900">
        {label}
      </Label>
      <Input
        id={id}
        name={id}
        type="number"
        min="0"
        step={step}
        value={value ?? ''}
        disabled={disabled}
        onChange={(event) => {
          const nextValue = event.target.value;
          onChange(nextValue === '' ? '' : Number(nextValue));
        }}
        className="h-auto rounded-xl border-neutral-300 bg-white px-4 py-3 text-sm"
      />
    </div>
  );
}
