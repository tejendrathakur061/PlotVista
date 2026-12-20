import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import NumericInput from '../components/NumericInput';

export default function Step3Pricing({
  formState,
  onChange,
  onBack,
  onNext,
  disabled,
  saving,
  error,
}) {
  const isSale = formState.listingMode === 'sale';

  return (
    <form
      className="space-y-7"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
    >
      <header className="space-y-2">
        <h2 className="font-heading text-2xl text-neutral-950">Pricing</h2>
        <p className="text-sm text-neutral-600">
          Enter non-negative amounts for this listing.
        </p>
      </header>

      <div className="space-y-2">
        <Label htmlFor="currency">Currency</Label>
        <select
          id="currency"
          name="currency"
          value={formState.currency || 'USD'}
          disabled={disabled}
          onChange={(event) => onChange('currency', event.target.value)}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-neutral-700 focus:ring-2 focus:ring-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-100"
        >
          <option value="USD">USD</option>
          <option value="INR">INR</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
        </select>
      </div>

      {isSale ? (
        <NumericInput
          id="sale-price"
          label="Sale price"
          value={formState.salePrice}
          disabled={disabled}
          onChange={(value) => onChange('salePrice', value)}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <NumericInput
            id="rent-amount"
            label="Rent amount"
            value={formState.rentAmount}
            disabled={disabled}
            onChange={(value) => onChange('rentAmount', value)}
          />
          <div className="space-y-2">
            <Label htmlFor="rent-period">Rent period</Label>
            <select
              id="rent-period"
              name="rentPeriod"
              value={formState.rentPeriod ?? ''}
              disabled={disabled}
              onChange={(event) => onChange('rentPeriod', event.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-neutral-700 focus:ring-2 focus:ring-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-100"
            >
              <option value="">Select a rent period</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <NumericInput
            id="deposit"
            label="Deposit (optional)"
            value={formState.deposit}
            disabled={disabled}
            onChange={(value) => onChange('deposit', value)}
          />
          <NumericInput
            id="maintenance"
            label="Maintenance (optional)"
            value={formState.maintenance}
            disabled={disabled}
            onChange={(value) => onChange('maintenance', value)}
          />
        </div>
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
