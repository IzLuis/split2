'use client';

import { useMemo, useState } from 'react';
import { RiBarChart2Line, RiPieChart2Line, RiTeamLine } from '@remixicon/react';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { BarList } from '@/components/charts/bar-list';
import { compactMoney, monthLabels } from '@/components/charts/chart-format';
import { ColumnChart, ColumnTable, type ColumnDatum } from '@/components/charts/column-chart';
import type { ChartSeries } from '@/components/charts/chart-legend';
import { SplitBar } from '@/components/charts/split-bar';
import { Inset } from '@/components/ui/surface';
import { tx, type Locale } from '@/lib/i18n/shared';
import type { ProfileStats } from '@/lib/stats';
import { formatCurrency } from '@/lib/utils';

type View = 'chart' | 'table';

export function ProfileCharts({
  monthlyByCurrency,
  sharesByGroup,
  splitTypeCounts,
  locale,
}: Pick<ProfileStats, 'monthlyByCurrency' | 'sharesByGroup' | 'splitTypeCounts'> & { locale: Locale }) {
  const currencies = useMemo(() => {
    const weight = new Map<string, number>();
    for (const [currency, points] of Object.entries(monthlyByCurrency)) {
      weight.set(currency, points.reduce((sum, point) => sum + point.paidCents + point.shareCents, 0));
    }
    for (const [currency, groups] of Object.entries(sharesByGroup)) {
      weight.set(currency, (weight.get(currency) ?? 0) + groups.reduce((sum, group) => sum + group.amountCents, 0));
    }
    return [...weight.entries()].filter(([, total]) => total > 0).sort((a, b) => b[1] - a[1]).map(([code]) => code);
  }, [monthlyByCurrency, sharesByGroup]);

  const [currency, setCurrency] = useState(currencies[0] ?? 'USD');
  const [view, setView] = useState<View>('chart');

  const series: ChartSeries[] = [
    { key: 'paid', label: tx(locale, 'You paid', 'Pagaste'), swatchClass: 'bg-chart-1' },
    { key: 'share', label: tx(locale, 'Your share', 'Tu consumo'), swatchClass: 'bg-chart-2' },
  ];

  const data: ColumnDatum[] = (monthlyByCurrency[currency] ?? []).map((point) => {
    const labels = monthLabels(point.month, locale);
    return {
      key: point.month,
      label: labels.short,
      fullLabel: labels.full,
      values: [point.paidCents, point.shareCents],
    };
  });
  const hasMonthly = data.some((datum) => datum.values.some((value) => value > 0));
  const money = (cents: number) => formatCurrency(cents, currency);

  const splitSegments = [
    { key: 'equal', label: tx(locale, 'Equal split', 'Partes iguales'), value: splitTypeCounts.equal, swatchClass: 'bg-chart-1' },
    { key: 'custom', label: tx(locale, 'Custom amounts', 'Montos personalizados'), value: splitTypeCounts.custom, swatchClass: 'bg-chart-2' },
    { key: 'percentage', label: tx(locale, 'Percentages', 'Porcentajes'), value: splitTypeCounts.percentage, swatchClass: 'bg-chart-3' },
  ];

  return (
    <div className="flex flex-col gap-3">
      <Inset className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <RiBarChart2Line className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
            <div className="min-w-0">
              <p className="text-body-medium text-text-primary">{tx(locale, 'Last 12 months', 'Últimos 12 meses')}</p>
              <p className="text-caption-1-regular text-text-secondary">
                {tx(locale, 'What you paid vs. what was yours', 'Lo que pagaste vs. lo que te tocaba')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currencies.length > 1 ? (
              <SegmentedControl
                aria-label={tx(locale, 'Currency', 'Moneda')}
                selectedKeys={[currency]}
                onSelectionChange={(keys) => {
                  const next = [...keys][0];
                  if (typeof next === 'string') setCurrency(next);
                }}
              >
                {currencies.map((code) => (
                  <SegmentedControlItem key={code} id={code}>{code}</SegmentedControlItem>
                ))}
              </SegmentedControl>
            ) : null}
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
        </div>

        {!hasMonthly ? (
          <p className="py-8 text-center text-body-regular text-text-tertiary">
            {tx(locale, 'No expenses in the last 12 months yet.', 'Aún no hay gastos en los últimos 12 meses.')}
          </p>
        ) : view === 'chart' ? (
          <ColumnChart
            key={currency}
            data={data}
            series={series}
            formatValue={money}
            formatAxis={(cents) => compactMoney(cents, currency)}
            ariaLabel={tx(
              locale,
              `Monthly paid vs. share in ${currency}. Use the arrow keys to read each month.`,
              `Pagado vs. consumo por mes en ${currency}. Usa las flechas para leer cada mes.`,
            )}
          />
        ) : (
          <ColumnTable data={data} series={series} formatValue={money} firstColumnLabel={tx(locale, 'Month', 'Mes')} />
        )}
      </Inset>

      <div className="grid gap-3 md:grid-cols-2">
        <Inset className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-2">
            <RiTeamLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
            <p className="text-body-medium text-text-primary">
              {tx(locale, `Your share by group (${currency})`, `Tu consumo por grupo (${currency})`)}
            </p>
          </div>
          <BarList
            key={currency}
            items={(sharesByGroup[currency] ?? []).map((group) => ({
              key: group.groupId,
              label: group.label,
              value: group.amountCents,
            }))}
            formatValue={money}
            emptyLabel={tx(locale, 'Nothing here yet.', 'Aún no hay nada aquí.')}
          />
        </Inset>

        <Inset className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-2">
            <RiPieChart2Line className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
            <p className="text-body-medium text-text-primary">{tx(locale, 'How you split', 'Cómo divides')}</p>
          </div>
          <SplitBar
            segments={splitSegments}
            ariaLabel={splitSegments.map((segment) => `${segment.label}: ${segment.value}`).join(', ')}
            emptyLabel={tx(locale, 'Create an expense to see this.', 'Crea un gasto para ver esto.')}
          />
        </Inset>
      </div>
    </div>
  );
}
