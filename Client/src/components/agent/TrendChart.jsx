import { formatDateBucket, formatNumber } from '@/lib/analyticsFormat';

/**
 * Lightweight monochrome bar chart. No chart library is used.
 */
export default function TrendChart({
  title,
  data = [],
  total = 0,
  emptyLabel = 'No activity in this range',
}) {
  const width = 320;
  const height = 96;
  const gap = 2;
  const safeData = Array.isArray(data) ? data : [];
  const max = Math.max(1, ...safeData.map((point) => Number(point.count) || 0));
  const barWidth =
    safeData.length > 0
      ? Math.max(1, (width - gap * (safeData.length - 1)) / safeData.length)
      : 0;

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
          {title}
        </h3>
        <span className="font-serif text-xl font-semibold text-neutral-900">
          {formatNumber(total)}
        </span>
      </div>

      <div className="mt-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-24 w-full text-neutral-800"
          role="img"
          aria-label={`${title} trend`}
        >
          <line
            x1="0"
            y1={height - 1}
            x2={width}
            y2={height - 1}
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="1"
          />
          {safeData.map((point, index) => {
            const count = Number(point.count) || 0;
            const barHeight = count > 0 ? Math.max(2, (count / max) * height) : 0;
            const x = index * (barWidth + gap);
            const y = height - barHeight;
            return (
              <rect
                key={point.date || index}
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx="1.5"
                fill="currentColor"
                opacity={count > 0 ? 0.84 : 0.08}
              />
            );
          })}
        </svg>

        {total === 0 && (
          <p className="mt-1 text-xs text-neutral-500">{emptyLabel}</p>
        )}

        {safeData.length > 0 && (
          <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500">
            <span>{formatDateBucket(safeData[0].date)}</span>
            <span>{formatDateBucket(safeData[safeData.length - 1].date)}</span>
          </div>
        )}
      </div>
    </section>
  );
}
