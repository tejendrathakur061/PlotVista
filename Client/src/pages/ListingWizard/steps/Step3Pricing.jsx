import { ArrowLeft, ArrowRight } from 'lucide-react';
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
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
    >
      <header className="space-y-1.5">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          Pricing
        </h2>
        <p className="text-sm text-neutral-600">
          {isSale
            ? 'Set the sale price and currency for this listing.'
            : 'Add the rent amount, period, and any extra monthly costs.'}{' '}
          Enter non-negative amounts.
        </p>
      </header>

      <div className="space-y-2 sm:max-w-xs">
        <Label
          htmlFor="currency"
          className="text-sm font-medium text-neutral-900"
        >
          Currency
        </Label>
        <select
          id="currency"
          name="currency"
          value={formState.currency || 'USD'}
          disabled={disabled}
          onChange={(event) => onChange('currency', event.target.value)}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
        >
          <option value="USD">USD</option>
          <option value="INR">INR</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
        </select>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-5 sm:p-6">
        {isSale ? (
          <div className="sm:max-w-sm">
            <NumericInput
              id="sale-price"
              label="Sale price"
              value={formState.salePrice}
              disabled={disabled}
              onChange={(value) => onChange('salePrice', value)}
            />
          </div>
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
              <Label
                htmlFor="rent-period"
                className="text-sm font-medium text-neutral-900"
              >
                Rent period
              </Label>
              <select
                id="rent-period"
                name="rentPeriod"
                value={formState.rentPeriod ?? ''}
                disabled={disabled}
                onChange={(event) =>
                  onChange('rentPeriod', event.target.value)
                }
                className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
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
      </div>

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
