import type { Locale } from '@/lib/i18n/shared';

const intlLocale = (locale: Locale) => (locale === 'es' ? 'es-MX' : 'en-US');

/** "Mar" / "mar" for the axis and "March 2026" / "marzo 2026" for tooltips. */
export function monthLabels(monthKey: string, locale: Locale) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, (month ?? 1) - 1, 1));
  const short = new Intl.DateTimeFormat(intlLocale(locale), { month: 'short', timeZone: 'UTC' })
    .format(date)
    .replace('.', '');
  const full = new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(date);
  return {
    short: short.charAt(0).toUpperCase() + short.slice(1),
    full: full.charAt(0).toUpperCase() + full.slice(1),
  };
}

/** Compact money for axis ticks: "$1.2K". Values are cents. */
export function compactMoney(cents: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(cents / 100);
}

export function compactCount(value: number) {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}
