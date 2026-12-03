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
      className="space-y-7"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
    >
      <header className="space-y-2">
        <h2 className="font-heading text-2xl text-neutral-950">
          {formState.propertyType.replace(/[-_]/g, ' ')} details
        </h2>
        <p className="text-sm text-neutral-600">
          Add details specific to this property type.
        </p>
      </header>

      {typeSpecificCleared && (
        <p
          className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900"
          role="status"
        >
          Type-specific fields cleared because property type changed.
        </p>
      )}

      {fields.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2">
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
        <p className="text-sm text-neutral-600">
          No additional fields are configured for this property type.
        </p>
      )}

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-between border-t border-neutral-200 pt-5">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={disabled || saving}
        >
          Back
        </Button>
        <Button type="submit" size="lg" disabled={disabled || saving}>
          {saving ? 'Saving…' : 'Next'}
        </Button>
      </div>
    </form>
  );
}
