const detectBrowser = (userAgent) => {
  if (/OPR\/|Opera\//i.test(userAgent)) return 'Opera';
  if (/Edg(?:e|A|iOS)?\//i.test(userAgent)) return 'Microsoft Edge';
  if (/FxiOS\//i.test(userAgent)) return 'Firefox';
  if (/Firefox\//i.test(userAgent)) return 'Firefox';
  if (/CriOS\//i.test(userAgent)) return 'Chrome';
  if (/Chrome\//i.test(userAgent)) return 'Chrome';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return '';
};

const detectPlatform = (userAgent) => {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iOS';
  if (/Android/i.test(userAgent)) return 'Android';
  if (/Windows NT/i.test(userAgent)) return 'Windows';
  if (/Mac OS X/i.test(userAgent)) return 'macOS';
  if (/Linux/i.test(userAgent)) return 'Linux';
  return '';
};

export const getDeviceName = (userAgent) => {
  const browser = detectBrowser(userAgent || '');
  const platform = detectPlatform(userAgent || '');
  if (browser && platform) return `${browser} on ${platform}`;
  if (platform) return platform;
  if (browser) return browser;
  return 'Unknown device';
};
