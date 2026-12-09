/** Display formatting shared by search cards and the listing detail page. */

const currency = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const RENT_PERIOD_LABELS = {
  monthly: 'month',
  yearly: 'year',
};

/**
 * Sale listings show a bare amount. Rent listings always show their period;
 * a rent listing with no stored period is presented as monthly.
 */
export const formatListingPrice = (price, { mode, rentPeriod } = {}) => {
  if (!Number.isFinite(price)) return 'Price on request';
  const amount = currency.format(price);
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
