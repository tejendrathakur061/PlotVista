export const toNumber = (value) =>
  Number.isFinite(Number(value)) ? Number(value) : 0;

export const formatNumber = (value) =>
  toNumber(value).toLocaleString(undefined, { maximumFractionDigits: 0 });

export const formatRating = (average, count) => {
  if (average == null || !count) return '—';
  return `${Number(average).toFixed(1)} (${formatNumber(count)})`;
};

export const formatDateBucket = (date) => {
  if (!date) return '';
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return String(date);
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
};

export const seriesTotal = (data) =>
  (Array.isArray(data) ? data : []).reduce(
    (sum, point) => sum + toNumber(point.count),
    0,
  );

export const stageNote = (stage) => {
  if (!stage) return '—';
  if (stage === 'withdrawn') return 'withdrawn (historical)';
  if (stage !== 'active') return `${stage} (historical)`;
  return stage;
};

export const uniqueViewsMetric = ({ views, uniqueViews }) => {
  const totalViews = toNumber(views);
  const unique = toNumber(uniqueViews);
  if (unique > 0 || totalViews === 0) {
    return { value: unique, label: 'Unique views', fallback: false };
  }
  return {
    value: totalViews,
    label: 'Unique views (using total views)',
    fallback: true,
  };
};

export const ordinal = (value) => {
  const number = toNumber(value);
  const mod100 = number % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${number}th`;
  switch (number % 10) {
    case 1:
      return `${number}st`;
    case 2:
      return `${number}nd`;
    case 3:
      return `${number}rd`;
    default:
      return `${number}th`;
  }
};
