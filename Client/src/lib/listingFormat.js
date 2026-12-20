/** Display formatting shared by search cards and the listing detail page. */

import { convert } from '@/lib/currency';
import { formatCurrency } from '@/lib/format';

const RENT_PERIOD_LABELS = {
  monthly: 'month',
  yearly: 'year',
};

/**
 * Sale listings show a bare amount. Rent listings always show their period;
 * a rent listing with no stored period is presented as monthly.
 *
 * `fromCurrency` is the listing's stored currency. `toCurrency` is the buyer's
 * display currency. When `toCurrency` is omitted, the stored currency is used.
 */
export const formatListingPrice = (
  price,
  { mode, rentPeriod, fromCurrency = 'USD', toCurrency, locale = 'en' } = {},
) => {
  if (!Number.isFinite(price)) return 'Price on request';
  const displayCurrency = toCurrency || fromCurrency || 'USD';
  const displayAmount = toCurrency
    ? convert(price, fromCurrency, toCurrency)
    : price;
  const amount = formatCurrency(displayAmount, displayCurrency, locale);
  if (mode !== 'rent') return amount;
  return `${amount} / ${RENT_PERIOD_LABELS[rentPeriod] || 'month'}`;
};

export const formatArea = (area, areaUnit) => {
  if (!Number.isFinite(area)) return null;
  const unit = areaUnit === 'sqm' ? 'sq m' : 'sq ft';
  return `${new Intl.NumberFormat().format(area)} ${unit}`;
};

export const listingModeLabel = (mode) =>
  mode === 'rent' ? 'For rent' : mode === 'sale' ? 'For sale' : 'Listing';
