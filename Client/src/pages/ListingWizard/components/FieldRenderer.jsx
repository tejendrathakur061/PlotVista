import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const getOptionDetails = (option) =>
  typeof option === 'string'
    ? { value: option, label: option }
    : { value: option.value, label: option.label ?? option.value };

export default function FieldRenderer({
  field,
  value,
  onChange,
  disabled = false,
}) {
  const inputId = `type-specific-${field.key}`;
  const required = !field.optional;

  if (field.type === 'boolean') {
    return (
      <label
        htmlFor={inputId}
        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm text-neutral-900 transition-colors ${
          value
            ? 'border-sky-600 bg-sky-50'
            : 'border-neutral-200 bg-white hover:border-neutral-300'
        } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        <input
          id={inputId}
          name={field.key}
          type="checkbox"
          checked={Boolean(value)}
          required={required}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4 accent-sky-600"
        />
        <span>
          {field.label}
          {required ? ' (required)' : ''}
        </span>
      </label>
    );
  }

  if (field.type === 'select') {
    return (
      <div className="space-y-2">
        <Label
          htmlFor={inputId}
          className="text-sm font-medium text-neutral-900"
        >
          {field.label}
          {required ? ' (required)' : ''}
        </Label>
        <select
          id={inputId}
          name={field.key}
          value={value ?? ''}
          required={required}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
        >
          <option value="">Select {field.label.toLowerCase()}</option>
          {(field.options || []).map((option) => {
            const details = getOptionDetails(option);
            return (
              <option key={details.value} value={details.value}>
                {details.label}
              </option>
            );
          })}
        </select>
      </div>
    );
  }

  if (field.type === 'text' || field.type === 'number') {
    return (
      <div className="space-y-2">
        <Label
          htmlFor={inputId}
          className="text-sm font-medium text-neutral-900"
        >
          {field.label}
          {required ? ' (required)' : ''}
        </Label>
        <Input
          id={inputId}
          name={field.key}
          type={field.type}
          value={value ?? ''}
          required={required}
          disabled={disabled}
          step={field.type === 'number' ? 'any' : undefined}
          onChange={(event) => {
            const nextValue = event.target.value;
            onChange(
              field.type === 'number' && nextValue !== ''
                ? Number(nextValue)
                : nextValue,
            );
          }}
          className="h-auto rounded-xl border-neutral-300 bg-white px-4 py-3 text-sm"
        />
      </div>
    );
  }

  throw new Error(`Unsupported property field type: ${field.type}`);
}
