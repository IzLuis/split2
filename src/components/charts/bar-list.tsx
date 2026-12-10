'use client';

import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { cx } from '@/utils/cx';

export type BarListItem = {
  key: string;
  label: string;
  value: number;
  /** Optional secondary line under the bar. */
  detail?: string;
  /** Optional leading visual, e.g. an avatar. */
  leading?: ReactNode;
};

/**
 * Ranked horizontal bars, one series. Every bar is labeled with its value, so
 * no tooltip is needed; the list is readable as-is by screen readers.
 */
export function BarList({
  items,
  formatValue,
  barClassName = 'bg-chart-1',
  emptyLabel,
}: {
  items: BarListItem[];
  formatValue: (value: number) => string;
  barClassName?: string;
  emptyLabel: string;
}) {
  const reduceMotion = useReducedMotion();
  const max = Math.max(0, ...items.map((item) => item.value));

  if (items.length === 0 || max <= 0) {
    return <p className="text-body-regular text-text-tertiary">{emptyLabel}</p>;
  }

  return (
    <ol className="flex flex-col gap-3">
      {items.map((item, index) => (
        <li key={item.key} className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-w-0 items-center gap-2">
            {item.leading}
            <span className="min-w-0 flex-1 truncate text-body-medium text-text-primary">{item.label}</span>
            <span className="shrink-0 text-body-medium tabular-nums text-text-primary">{formatValue(item.value)}</span>
          </div>
          <div className="h-2.5 w-full" aria-hidden>
            <motion.div
              className={cx('h-full rounded-e-sm', barClassName)}
              initial={reduceMotion ? false : { width: 0 }}
              animate={{ width: `${Math.max(1.5, (item.value / max) * 100)}%` }}
              transition={{ duration: 0.7, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          {item.detail ? (
            <p className="truncate text-caption-1-regular tabular-nums text-text-secondary">{item.detail}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
