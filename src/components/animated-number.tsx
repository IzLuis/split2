'use client';

import { SlidingNumber } from '@animate-ui/react/primitives/texts/sliding-number';
import { cx } from '@/utils/cx';
import { formatCurrency } from '@/lib/utils';

/*
 * Numbers that roll into place like an odometer (Animate UI's SlidingNumber):
 * from 0 on first view, then from the old value to the new one. The rolling
 * digits are hidden from screen readers, which get the final value as text.
 * Animate UI honours reduced motion on its own.
 */

/** A whole number, e.g. a count on a stat tile. Safe to render from server components. */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const rounded = Math.round(value);
  return (
    <span className={cx('inline-flex tabular-nums', className)}>
      <SlidingNumber number={rounded} thousandSeparator="," aria-hidden />
      <span className="sr-only">{rounded}</span>
    </span>
  );
}

/** Splits "MX$4,000.00" around its digits so only the digits roll. */
function moneyParts(cents: number, currency: string) {
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() });
  const parts = formatter.formatToParts(cents / 100);
  const firstDigit = parts.findIndex((part) => part.type === 'integer');
  const lastDigit = parts.findLastIndex((part) => part.type === 'integer' || part.type === 'fraction');
  const join = (list: Intl.NumberFormatPart[]) =>
    list.filter((part) => part.type !== 'minusSign').map((part) => part.value).join('');
  return {
    prefix: join(parts.slice(0, firstDigit)),
    suffix: join(parts.slice(lastDigit + 1)),
    decimals: formatter.resolvedOptions().maximumFractionDigits ?? 2,
  };
}

/** A money amount in cents. The sign is left to the caller (balances show it as a label or chip). */
export function AnimatedMoney({
  cents,
  currency,
  className,
}: {
  cents: number;
  currency: string;
  className?: string;
}) {
  const magnitude = Math.abs(Math.round(cents));
  const { prefix, suffix, decimals } = moneyParts(magnitude, currency);
  return (
    <span className={cx('inline-flex items-baseline tabular-nums', className)}>
      <span aria-hidden className="inline-flex items-baseline">
        {prefix}
        <SlidingNumber
          number={magnitude / 100}
          decimalPlaces={decimals}
          decimalSeparator="."
          thousandSeparator=","
        />
        {suffix}
      </span>
      <span className="sr-only">{formatCurrency(magnitude, currency)}</span>
    </span>
  );
}
