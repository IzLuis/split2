'use client';

import { useState } from 'react';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { BarList, type BarListItem } from '@/components/charts/bar-list';
import { compactCount, monthLabels } from '@/components/charts/chart-format';
import { ColumnChart, ColumnTable, type ColumnDatum } from '@/components/charts/column-chart';
import type { ChartSeries } from '@/components/charts/chart-legend';
import { tx, type Locale } from '@/lib/i18n/shared';
import type { GlobalAdminStats } from '@/lib/stats';

export function AdminActivityChart({
  monthlyActivity,
  locale,
}: {
  monthlyActivity: GlobalAdminStats['monthlyActivity'];
  locale: Locale;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const series: ChartSeries[] = [
    { key: 'expenses', label: tx(locale, 'Expenses', 'Gastos'), swatchClass: 'bg-chart-1' },
    { key: 'settlements', label: tx(locale, 'Settlements', 'Pagos'), swatchClass: 'bg-chart-2' },
  ];
  const data: ColumnDatum[] = monthlyActivity.map((point) => {
    const labels = monthLabels(point.month, locale);
    return { key: point.month, label: labels.short, fullLabel: labels.full, values: [point.expenses, point.settlements] };
  });
  const whole = (value: number) => String(Math.round(value));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <SegmentedControl
          aria-label={tx(locale, 'View', 'Vista')}
          selectedKeys={[view]}
          onSelectionChange={(keys) => {
            const next = [...keys][0];
            if (next === 'chart' || next === 'table') setView(next);
          }}
        >
          <SegmentedControlItem id="chart">{tx(locale, 'Chart', 'Gráfica')}</SegmentedControlItem>
          <SegmentedControlItem id="table">{tx(locale, 'Table', 'Tabla')}</SegmentedControlItem>
        </SegmentedControl>
      </div>
      {view === 'chart' ? (
        <ColumnChart
          data={data}
          series={series}
          formatValue={whole}
          formatAxis={(value) => (Number.isInteger(value) ? compactCount(value) : '')}
          ariaLabel={tx(
            locale,
            'Expenses and settlements recorded per month. Use the arrow keys to read each month.',
            'Gastos y pagos registrados por mes. Usa las flechas para leer cada mes.',
          )}
        />
      ) : (
        <ColumnTable data={data} series={series} formatValue={whole} firstColumnLabel={tx(locale, 'Month', 'Mes')} />
      )}
    </div>
  );
}

export function AdminRankedBars({
  items,
  barClassName,
  locale,
}: {
  items: BarListItem[];
  barClassName?: string;
  locale: Locale;
}) {
  return (
    <BarList
      items={items}
      barClassName={barClassName}
      formatValue={(value) => `${value} ${tx(locale, value === 1 ? 'expense' : 'expenses', value === 1 ? 'gasto' : 'gastos')}`}
      emptyLabel="—"
    />
  );
}
