export const formatDate = (value, locale = 'en', options = {}) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(locale, options);
};

export const formatNumber = (value, locale = 'en', options = {}) => {
  if (value === null || value === undefined || value === '') return '';
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return number.toLocaleString(locale, options);
};

export const formatCurrency = (amount, currency = 'USD', locale = 'en', options = {}) => {
  if (amount === null || amount === undefined || amount === '') return '';
  const number = Number(amount);
  if (!Number.isFinite(number)) return '';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
    ...options,
  }).format(number);
};