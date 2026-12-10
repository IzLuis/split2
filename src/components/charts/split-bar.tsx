'use client';

import { motion, useReducedMotion } from 'motion/react';
import { cx } from '@/utils/cx';

export type SplitSegment = {
  key: string;
  label: string;
  value: number;
  swatchClass: string;
};

/** Parts of a whole as one segmented bar, with a legend that carries the numbers. */
export function SplitBar({
  segments,
  emptyLabel,
  ariaLabel,
}: {
  segments: SplitSegment[];
  emptyLabel: string;
  ariaLabel: string;
}) {
  const reduceMotion = useReducedMotion();
  const visible = segments.filter((segment) => segment.value > 0);
  const total = visible.reduce((sum, segment) => sum + segment.value, 0);

  if (total <= 0) {
    return <p className="text-body-regular text-text-tertiary">{emptyLabel}</p>;
  }

  const percent = (value: number) => Math.round((value / total) * 100);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-6 w-full gap-0.5" role="img" aria-label={ariaLabel}>
        {visible.map((segment, index) => (
          <motion.div
            key={segment.key}
            className={cx(
              'h-full min-w-1',
              segment.swatchClass,
              index === 0 && 'rounded-s-sm',
              index === visible.length - 1 && 'rounded-e-sm',
            )}
            initial={reduceMotion ? false : { flexGrow: 0.0001 }}
            animate={{ flexGrow: segment.value }}
            style={{ flexBasis: 0 }}
            transition={{ duration: 0.8, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-1.5">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2 text-body-regular text-text-secondary">
            <span className={cx('size-2.5 shrink-0 rounded-sm', segment.swatchClass)} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{segment.label}</span>
            <span className="tabular-nums text-text-primary">{segment.value}</span>
            <span className="w-10 text-end tabular-nums text-text-tertiary">
              {segment.value > 0 ? `${percent(segment.value)}%` : '—'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
