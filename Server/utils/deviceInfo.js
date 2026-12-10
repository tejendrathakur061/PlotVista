const FALLBACK_DEVICE_NAME = 'Browser on this device';

const detectBrowser = (userAgent) => {
  if (/OPR\/|Opera\//i.test(userAgent)) return 'Opera';
  if (/Edg(?:e|A|iOS)?\//i.test(userAgent)) return 'Microsoft Edge';
  if (/SamsungBrowser\//i.test(userAgent)) return 'Samsung Internet';
  if (/FxiOS\/|Firefox\//i.test(userAgent)) return 'Firefox';
  if (/CriOS\/|Chrome\//i.test(userAgent)) return 'Chrome';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return '';
};

const detectPlatform = (userAgent) => {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iOS';
  if (/Android/i.test(userAgent)) return 'Android';
  if (/Windows NT|Windows Phone/i.test(userAgent)) return 'Windows';
  if (/CrOS/i.test(userAgent)) return 'ChromeOS';
  if (/Mac OS X|Macintosh/i.test(userAgent)) return 'macOS';
  if (/Linux|X11|Ubuntu/i.test(userAgent)) return 'Linux';
  return '';
};

/**
 * Readable device label for the session list.
 *
 * Examples: "Chrome on Windows", "Safari on iOS", "Firefox". Tools such as
 * curl and scripts send no browser or platform name, so they get a plain
 * fallback instead of a label that looks like an error.
 */
export const getDeviceName = (userAgent) => {
  const agent = typeof userAgent === 'string' ? userAgent : '';
  const browser = detectBrowser(agent);
  const platform = detectPlatform(agent);
  if (browser && platform) return `${browser} on ${platform}`;
  if (platform) return platform;
  if (browser) return browser;
  return FALLBACK_DEVICE_NAME;
};

export { FALLBACK_DEVICE_NAME };

/**
 * Read a stored device name. Sessions saved before the parser improved hold
 * "Unknown device", so that label is replaced here and never reaches the UI.
 */
export const readableDeviceName = (name) => {
  const value = typeof name === 'string' ? name.trim() : '';
  if (!value || value.toLowerCase() === 'unknown device') {
    return FALLBACK_DEVICE_NAME;
  }
  return value;
};
