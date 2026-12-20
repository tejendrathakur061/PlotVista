/**
 * The one place for daily digest schedule and behavior.
 */
export const DIGEST_WINDOW_HOURS = 24;
export const DIGEST_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const DIGEST_BATCH_SIZE = 500;
export const DIGEST_ENABLED =
  process.env.NOTIFICATION_DIGEST_ENABLED !== 'false' &&
  process.env.DISABLE_NOTIFICATION_DIGEST !== 'true';

export const digestDateKey = (date = new Date()) => {
  const value = new Date(date);
  return value.toISOString().slice(0, 10);
};

export const digestSubject = () => 'Your PlotVista notification digest';
