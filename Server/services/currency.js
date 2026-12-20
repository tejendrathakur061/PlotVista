import {
  BASE_CURRENCY,
  EXCHANGE_RATES,
  SUPPORTED_CURRENCIES,
  isSupportedCurrency,
} from '../config/currency.js';

const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

export const convert = (amount, fromCurrency, toCurrency) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;

  const from = isSupportedCurrency(fromCurrency) ? fromCurrency : BASE_CURRENCY;
  const to = isSupportedCurrency(toCurrency) ? toCurrency : BASE_CURRENCY;
  if (from === to) return round2(value);

  const fromRate = EXCHANGE_RATES[from];
  const toRate = EXCHANGE_RATES[to];
  if (!fromRate || !toRate) return round2(value);

  // Rates are relative to the base currency.
  const converted = (value / fromRate) * toRate;
  return round2(converted);
};

export const formatForDisplay = (amount, currency = BASE_CURRENCY, locale = 'en') => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';
  const safeCurrency = isSupportedCurrency(currency) ? currency : BASE_CURRENCY;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value} ${safeCurrency}`;
  }
};

export const getSupportedCurrencies = () => [...SUPPORTED_CURRENCIES];