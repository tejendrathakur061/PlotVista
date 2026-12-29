import { ArrowLeft, ArrowRight, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PROPERTY_TYPE_CONFIG } from '@/config/propertyTypes';
import FieldRenderer from '../components/FieldRenderer';

export default function Step2TypeSpecific({
  formState,
  onChange,
  onBack,
  onNext,
  disabled,
  saving,
  error,
  typeSpecificCleared,
}) {
  const fields = PROPERTY_TYPE_CONFIG[formState.propertyType]?.fields || [];
  const typeSpecific = formState.typeSpecific || {};

  const handleFieldChange = (key, value) => {
    onChange('typeSpecific', { ...typeSpecific, [key]: value });
  };

  return (
    <form
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
    >
      <header className="space-y-1.5">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          <span className="capitalize">
            {formState.propertyType.replace(/[-_]/g, ' ')}
          </span>{' '}
          details
        </h2>
        <p className="text-sm text-neutral-600">
          Add details specific to this property type.
        </p>
      </header>

      {typeSpecificCleared && (
        <p
          className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900"
          role="status"
        >
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          Type-specific fields cleared because property type changed.
        </p>
      )}

      {fields.length > 0 ? (
        <div className="grid gap-5 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-5 sm:grid-cols-2 sm:p-6">
          {fields.map((field) => (
            <FieldRenderer
              key={field.key}
              field={field}
              value={typeSpecific[field.key]}
              disabled={disabled}
              onChange={(value) => handleFieldChange(field.key, value)}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">
          No additional fields are configured for this property type.
        </p>
      )}

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-between border-t border-neutral-100 pt-6">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={disabled || saving}
          className="h-11 rounded-full border-neutral-300 px-5 text-neutral-700"
        >
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
        <Button
          type="submit"
          disabled={disabled || saving}
          className="h-11 rounded-full bg-sky-600 px-6 text-sm font-medium text-white hover:bg-sky-700"
        >
          {saving ? 'Saving…' : 'Next'}
          {!saving && <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
    </form>
  );
}
