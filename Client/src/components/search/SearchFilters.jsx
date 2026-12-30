import { useState } from 'react';
import { Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useCurrency } from '@/components/CurrencyProvider';
import { getCurrencySymbol } from '@/lib/currency';
import {
  AGE_OPTIONS,
  AMENITY_OPTIONS,
  AREA_UNIT_OPTIONS,
  FURNISHING_OPTIONS,
  MODE_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  prettify,
  toggleValue,
} from '@/lib/searchParams';

const BED_OPTIONS = ['', '1', '2', '3', '4', '5'];
const BATH_OPTIONS = ['', '1', '2', '3', '4'];

const inputClasses =
  'h-9 rounded-lg border-neutral-200 bg-neutral-50 text-sm shadow-none focus-visible:border-neutral-900 focus-visible:bg-white focus-visible:ring-0';
const selectClasses =
  'h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 text-sm text-neutral-900 transition-colors hover:border-neutral-300 focus:border-neutral-900 focus:bg-white focus:outline-none';

function Section({ legend, hint, children }) {
  return (
    <fieldset className="border-t border-neutral-100 py-5 first:border-t-0 first:pt-0 last:pb-0">
      <legend className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
        {legend}
      </legend>
      <div className="space-y-3">{children}</div>
      {hint && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-neutral-500">
          {hint}
        </p>
      )}
    </fieldset>
  );
}

/** Numeric filter box that commits on blur or Enter instead of per keystroke. */
function NumberFilter({ label, value, onCommit, placeholder, adornment }) {
  const commit = (raw) => {
    const trimmed = String(raw ?? '').trim();
    if (trimmed === '') {
      onCommit(null);
      return;
    }
    const number = Number(trimmed);
    onCommit(Number.isFinite(number) && number >= 0 ? number : null);
  };

  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-neutral-500">
        {label}
      </span>
      <span className="relative block">
        {adornment && (
          <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs text-neutral-500">
            {adornment}
          </span>
        )}
        <Input
          // Remount when the URL value changes so the box cannot drift.
          key={Number.isFinite(value) ? value : 'empty'}
          type="number"
          min={0}
          inputMode="numeric"
          defaultValue={Number.isFinite(value) ? String(value) : ''}
          placeholder={placeholder}
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit(event.currentTarget.value);
              event.currentTarget.blur();
            }
          }}
          className={`${inputClasses} ${adornment ? 'pl-6' : ''}`}
        />
      </span>
    </label>
  );
}

function CheckGroup({ options, selected, onToggle }) {
  return (
    <div className="space-y-0.5">
      {options.map((option) => {
        const checked = selected.includes(option);
        return (
          <label
            key={option}
            className="-mx-2 flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-neutral-700 transition-colors hover:bg-neutral-50"
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(option)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                checked
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-neutral-300 bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900/20'
              }`}
            >
              {checked && <Check size={11} strokeWidth={3} />}
            </span>
            <span className="capitalize">{prettify(option)}</span>
          </label>
        );
      })}
    </div>
  );
}

function SelectFilter({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium text-neutral-500">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClasses}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function SearchFilters({ state, onChange }) {
  const { currency } = useCurrency();
  const currencySymbol = getCurrencySymbol(currency);
  const advancedActive =
    state.furnishing.length +
    state.amenities.length +
    (Number.isFinite(state.areaMin) || Number.isFinite(state.areaMax) ? 1 : 0) +
    (state.days ? 1 : 0) +
    (state.verifiedOnly ? 1 : 0);
  const [advancedOpen, setAdvancedOpen] = useState(advancedActive > 0);

  return (
    <div>
      <Section legend="Listing type">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1">
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.value || 'all'}
              type="button"
              aria-pressed={state.mode === option.value}
              onClick={() => onChange({ mode: option.value })}
              className={`h-7 rounded-md text-[13px] font-medium transition-all ${
                state.mode === option.value
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Section>

      <Section
        legend="Price"
        hint={`Sale price or rent amount, in whole ${currency}.`}
      >
        <div className="grid grid-cols-2 gap-2">
          <NumberFilter
            label="Min"
            value={state.priceMin}
            placeholder="0"
            adornment={currencySymbol}
            onCommit={(value) => onChange({ priceMin: value })}
          />
          <NumberFilter
            label="Max"
            value={state.priceMax}
            placeholder="Any"
            adornment={currencySymbol}
            onCommit={(value) => onChange({ priceMax: value })}
          />
        </div>
      </Section>

      <Section legend="Rooms">
        <div className="grid grid-cols-2 gap-2">
          <SelectFilter
            label="Bedrooms"
            value={
              Number.isFinite(state.bedroomsMin) ? String(state.bedroomsMin) : ''
            }
            onChange={(value) =>
              onChange({ bedroomsMin: value ? Number(value) : null })
            }
            options={BED_OPTIONS.map((value) => ({
              value,
              label: value ? `${value}+` : 'Any',
            }))}
          />
          <SelectFilter
            label="Bathrooms"
            value={
              Number.isFinite(state.bathroomsMin)
                ? String(state.bathroomsMin)
                : ''
            }
            onChange={(value) =>
              onChange({ bathroomsMin: value ? Number(value) : null })
            }
            options={BATH_OPTIONS.map((value) => ({
              value,
              label: value ? `${value}+` : 'Any',
            }))}
          />
        </div>
      </Section>

      <Section legend="Property type">
        <CheckGroup
          options={PROPERTY_TYPE_OPTIONS}
          selected={state.propertyTypes}
          onToggle={(option) =>
            onChange({ propertyTypes: toggleValue(state.propertyTypes, option) })
          }
        />
      </Section>

      <div className="border-t border-neutral-100 pt-5">
        <button
          type="button"
          onClick={() => setAdvancedOpen((open) => !open)}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between rounded-md px-1 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 transition-colors hover:text-neutral-900"
        >
          <span>More filters</span>
          <span className="flex items-center gap-2">
            {advancedActive > 0 && (
              <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-medium leading-none text-white">
                {advancedActive}
              </span>
            )}
            <span className="text-neutral-500">{advancedOpen ? '−' : '+'}</span>
          </span>
        </button>

        {advancedOpen && (
          <div className="mt-3 space-y-0">
            <Section
              legend="Area"
              hint="Matched only against listings recorded in the chosen unit."
            >
              <div className="grid grid-cols-2 gap-2">
                <NumberFilter
                  label="Min"
                  value={state.areaMin}
                  placeholder="0"
                  onCommit={(value) => onChange({ areaMin: value })}
                />
                <NumberFilter
                  label="Max"
                  value={state.areaMax}
                  placeholder="Any"
                  onCommit={(value) => onChange({ areaMax: value })}
                />
              </div>
              <SelectFilter
                label="Unit"
                value={state.areaUnit || 'sqft'}
                onChange={(value) => onChange({ areaUnit: value })}
                options={AREA_UNIT_OPTIONS}
              />
            </Section>

            <Section legend="Furnishing">
        <CheckGroup
          options={FURNISHING_OPTIONS}
          selected={state.furnishing}
          onToggle={(option) =>
            onChange({ furnishing: toggleValue(state.furnishing, option) })
          }
        />
      </Section>

      <Section
        legend="Amenities"
        hint="Matches listings that have every amenity you select."
      >
        <CheckGroup
          options={AMENITY_OPTIONS}
          selected={state.amenities}
          onToggle={(option) =>
            onChange({ amenities: toggleValue(state.amenities, option) })
          }
        />
      </Section>

      <Section legend="Listing age & agent">
        <SelectFilter
          label="Listed within"
          value={state.days}
          onChange={(value) => onChange({ days: value })}
          options={AGE_OPTIONS}
        />
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2.5 transition-colors hover:border-neutral-300">
          <span className="text-sm font-medium text-neutral-700">
            Verified agents only
          </span>
          <input
            type="checkbox"
            checked={state.verifiedOnly}
            onChange={(event) =>
              onChange({ verifiedOnly: event.target.checked })
            }
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900/20 ${
              state.verifiedOnly ? 'bg-sky-600' : 'bg-neutral-300'
            }`}
          >
            <span
              className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${
                state.verifiedOnly ? 'left-4.5' : 'left-0.5'
              }`}
            />
          </span>
        </label>
      </Section>
          </div>
        )}
      </div>
    </div>
  );
}
