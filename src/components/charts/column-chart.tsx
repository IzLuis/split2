'use client';

import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useElementWidth } from './use-element-width';
import { ChartLegend, type ChartSeries } from './chart-legend';
import { cx } from '@/utils/cx';

export type ColumnDatum = {
  key: string;
  /** Short axis label, e.g. "Mar". */
  label: string;
  /** Long label for the tooltip and the table, e.g. "March 2026". */
  fullLabel: string;
  values: number[];
};

const HEIGHT = 220;
const MARGIN = { top: 12, right: 4, bottom: 26, left: 52 };
const MAX_BAR = 24;
const BAR_GAP = 2;
const RADIUS = 4;

function niceScale(max: number, ticks = 4) {
  if (!(max > 0)) return { max: 1, step: 0.25 };
  const raw = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = factor * magnitude;
  return { max: step * ticks, step };
}

/** A column with its data end rounded and a square baseline. */
function columnPath(x: number, y: number, width: number, height: number) {
  const r = Math.min(RADIUS, width / 2, height);
  return [
    `M${x},${y + height}`,
    `V${y + r}`,
    `A${r},${r} 0 0 1 ${x + r},${y}`,
    `H${x + width - r}`,
    `A${r},${r} 0 0 1 ${x + width},${y + r}`,
    `V${y + height}`,
    'Z',
  ].join(' ');
}

const FILL_CLASS = ['fill-chart-1', 'fill-chart-2', 'fill-chart-3', 'fill-chart-4'] as const;

/**
 * Grouped columns (one to four series) over a shared category axis. Hover or
 * arrow keys reveal a tooltip with every series for that category.
 */
export function ColumnChart({
  data,
  series,
  formatValue,
  formatAxis,
  ariaLabel,
}: {
  data: ColumnDatum[];
  series: ChartSeries[];
  formatValue: (value: number) => string;
  formatAxis: (value: number) => string;
  ariaLabel: string;
}) {
  const [wrapperRef, width] = useElementWidth<HTMLDivElement>();
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const tooltipId = useId();

  const peak = useMemo(() => Math.max(0, ...data.flatMap((datum) => datum.values)), [data]);
  const scale = niceScale(peak);
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const band = data.length > 0 ? plotWidth / data.length : 0;
  const seriesCount = series.length;
  const barWidth = Math.max(
    2,
    Math.min(MAX_BAR, (band * 0.72 - BAR_GAP * (seriesCount - 1)) / seriesCount),
  );
  const groupWidth = barWidth * seriesCount + BAR_GAP * (seriesCount - 1);
  const yOf = (value: number) => MARGIN.top + plotHeight - (value / scale.max) * plotHeight;
  const labelEvery = band >= 34 ? 1 : band >= 18 ? 2 : 3;
  const ticks = Array.from({ length: Math.round(scale.max / scale.step) + 1 }, (_, index) => index * scale.step);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (data.length === 0) return;
    const last = data.length - 1;
    const current = active ?? last;
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = Math.min(last, current + 1);
    else if (event.key === 'ArrowLeft') next = Math.max(0, current - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else if (event.key === 'Escape') {
      setActive(null);
      return;
    }
    if (next !== null) {
      event.preventDefault();
      setActive(next);
    }
  };

  const activeDatum = active !== null ? data[active] : null;
  const tooltipLeft = active !== null ? MARGIN.left + band * active + band / 2 : 0;
  const tooltipTop = activeDatum ? yOf(Math.max(...activeDatum.values, 0)) : 0;

  return (
    <div className="flex flex-col gap-3">
      <ChartLegend series={series} />
      <div
        ref={wrapperRef}
        role="group"
        aria-label={ariaLabel}
        aria-describedby={activeDatum ? tooltipId : undefined}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((value) => value ?? data.length - 1)}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
        className="relative w-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        style={{ height: HEIGHT }}
      >
        {width > 0 ? (
          <svg width={width} height={HEIGHT} className="block overflow-visible" aria-hidden>
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={width - MARGIN.right}
                  y1={yOf(tick)}
                  y2={yOf(tick)}
                  className={tick === 0 ? 'stroke-chart-neutral' : 'stroke-separator-border'}
                  strokeWidth={1}
                  shapeRendering="crispEdges"
                />
                <text
                  x={MARGIN.left - 8}
                  y={yOf(tick)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-text-tertiary text-caption-1-regular tabular-nums"
                >
                  {formatAxis(tick)}
                </text>
              </g>
            ))}

            {data.map((datum, index) => {
              const bandX = MARGIN.left + band * index;
              const groupX = bandX + (band - groupWidth) / 2;
              const dimmed = active !== null && active !== index;
              return (
                <g key={datum.key} style={{ opacity: dimmed ? 0.4 : 1, transition: 'opacity 150ms' }}>
                  {datum.values.map((value, seriesIndex) => {
                    if (!(value > 0)) return null;
                    const y = yOf(value);
                    const height = MARGIN.top + plotHeight - y;
                    return (
                      <motion.path
                        key={series[seriesIndex]?.key ?? seriesIndex}
                        d={columnPath(groupX + seriesIndex * (barWidth + BAR_GAP), y, barWidth, height)}
                        className={FILL_CLASS[seriesIndex % FILL_CLASS.length]}
                        style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
                        initial={reduceMotion ? false : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.6, delay: index * 0.035, ease: [0.22, 1, 0.36, 1] }}
                      />
                    );
                  })}
                  {index % labelEvery === (data.length - 1) % labelEvery ? (
                    <text
                      x={bandX + band / 2}
                      y={HEIGHT - 8}
                      textAnchor="middle"
                      className={cx(
                        'text-caption-1-regular',
                        active === index ? 'fill-text-primary' : 'fill-text-tertiary',
                      )}
                    >
                      {datum.label}
                    </text>
                  ) : null}
                  {/* Hit area: the whole band, so thin columns are easy to hover. */}
                  <rect
                    x={bandX}
                    y={MARGIN.top}
                    width={band}
                    height={plotHeight}
                    fill="transparent"
                    onPointerEnter={() => setActive(index)}
                  />
                </g>
              );
            })}
          </svg>
        ) : null}

        {activeDatum ? (
          <div
            id={tooltipId}
            role="status"
            className="pointer-events-none absolute z-10 min-w-36 rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-lg"
            style={{
              left: Math.min(Math.max(tooltipLeft, 80), Math.max(80, width - 80)),
              top: Math.max(0, tooltipTop - 8),
              transform: 'translate(-50%, -100%)',
            }}
          >
            <p className="text-caption-1-semibold text-text-primary">{activeDatum.fullLabel}</p>
            <ul className="mt-1 flex flex-col gap-0.5">
              {series.map((item, seriesIndex) => (
                <li key={item.key} className="flex items-center gap-2 text-caption-1-regular text-text-secondary">
                  <span className={cx('size-2 shrink-0 rounded-full', item.swatchClass)} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="text-caption-1-semibold tabular-nums text-text-primary">
                    {formatValue(activeDatum.values[seriesIndex] ?? 0)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The same numbers as a plain table, for anyone who prefers reading values. */
export function ColumnTable({
  data,
  series,
  formatValue,
  firstColumnLabel,
}: {
  data: ColumnDatum[];
  series: ChartSeries[];
  formatValue: (value: number) => string;
  firstColumnLabel: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border-table">
      <table className="w-full text-start">
        <thead>
          <tr className="border-b border-border-table bg-background-secondary-default">
            <th scope="col" className="px-3 py-2 text-start text-caption-1-semibold text-text-secondary">{firstColumnLabel}</th>
            {series.map((item) => (
              <th key={item.key} scope="col" className="px-3 py-2 text-end text-caption-1-semibold text-text-secondary">
                {item.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...data].reverse().map((datum) => (
            <tr key={datum.key} className="border-b border-border-table last:border-b-0">
              <th scope="row" className="px-3 py-2 text-start text-body-2-regular text-text-primary">{datum.fullLabel}</th>
              {datum.values.map((value, index) => (
                <td key={series[index]?.key ?? index} className="px-3 py-2 text-end text-body-2-regular tabular-nums text-text-primary">
                  {formatValue(value)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
