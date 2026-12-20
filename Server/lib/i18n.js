import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCALE_DIR = path.resolve(__dirname, '..', 'locales');

const cache = new Map();

export const loadLocale = (lang = 'en') => {
  if (cache.has(lang)) return cache.get(lang);
  const filePath = path.join(LOCALE_DIR, `${lang}.json`);
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    data = {};
  }
  cache.set(lang, data);
  return data;
};

const lookup = (obj, key) => {
  if (!obj || typeof obj !== 'object') return undefined;
  return key.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, obj);
};

export const translate = (key, lang = 'en', fallback = key) => {
  const value = lookup(loadLocale(lang), key);
  if (typeof value === 'string' && value.length > 0) return value;
  if (lang !== 'en') {
    const enValue = lookup(loadLocale('en'), key);
    if (typeof enValue === 'string' && enValue.length > 0) return enValue;
  }
  return fallback;
};

export const sendError = (res, status, key, extra = {}) => {
  return res.status(status).json({
    success: false,
    key,
    message: translate(key, 'en'),
    ...extra,
  });
};