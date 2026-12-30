export const BASE_CURRENCY = 'USD';
export const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'];
export const EXCHANGE_RATES = {
  USD: 1,
  INR: 83,
  EUR: 0.92,
  GBP: 0.79,
};
export const RATES_UPDATED_AT = '2026-01-01';
export const CURRENCY_SYMBOLS = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
};
export const getCurrencySymbol = (currency) =>
  CURRENCY_SYMBOLS[isSupportedCurrency(currency) ? currency : BASE_CURRENCY] || '$';

export const isSupportedCurrency = (value) =>
  typeof value === 'string' && SUPPORTED_CURRENCIES.includes(value);

export const convert = (amount, fromCurrency, toCurrency) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;
  const from = isSupportedCurrency(fromCurrency) ? fromCurrency : BASE_CURRENCY;
  const to = isSupportedCurrency(toCurrency) ? toCurrency : BASE_CURRENCY;
  if (from === to) return Math.round((value + Number.EPSILON) * 100) / 100;
  const fromRate = EXCHANGE_RATES[from];
  const toRate = EXCHANGE_RATES[to];
  if (!fromRate || !toRate) return Math.round((value + Number.EPSILON) * 100) / 100;
  return Math.round(((value / fromRate) * toRate + Number.EPSILON) * 100) / 100;
};