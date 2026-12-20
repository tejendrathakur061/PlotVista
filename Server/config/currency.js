// Config-driven currency settings. Rates are static and manually maintained.
// They are not fetched from a real-time FX API.

export const BASE_CURRENCY = 'USD';
export const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'];
export const EXCHANGE_RATES = {
  USD: 1,
  INR: 83,
  EUR: 0.92,
  GBP: 0.79,
};
// Date the rates above were last set.
export const RATES_UPDATED_AT = '2026-01-01';

export const isSupportedCurrency = (value) =>
  typeof value === 'string' && SUPPORTED_CURRENCIES.includes(value);