import { cx } from '@/utils/cx';

export type ChartSeries = {
  key: string;
  label: string;
  /** Background class for the swatch, e.g. `bg-chart-1`. */
  swatchClass: string;
};

export function ChartLegend({ series, className }: { series: ChartSeries[]; className?: string }) {
  if (series.length < 2) return null;
  return (
    <ul className={cx('flex flex-wrap items-center gap-x-4 gap-y-1', className)}>
      {series.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5 text-caption-1-medium text-text-secondary">
          <span className={cx('size-2.5 shrink-0 rounded-sm', item.swatchClass)} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
