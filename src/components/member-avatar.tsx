import { memberColorClasses } from '@/lib/member-colors';
import { cx } from '@/utils/cx';

const SIZES = {
  xs: 'size-5 text-caption-2-semibold',
  sm: 'size-7 text-caption-1-semibold',
  md: 'size-9 text-body-semibold',
  lg: 'size-12 text-headline-semibold',
} as const;

export function initialsFor(name: string) {
  const parts = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/[\s@._-]+/)
    .filter(Boolean);
  const letters = (parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '');
  return letters.toUpperCase();
}

/** Initials on the person's own color, the same in every group. */
export function MemberAvatar({
  name,
  colorIndex,
  size = 'md',
  className,
}: {
  name: string;
  colorIndex: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const color = memberColorClasses(colorIndex);
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full',
        SIZES[size],
        color.soft,
        color.ink,
        className,
      )}
    >
      {initialsFor(name)}
    </span>
  );
}

/** A small solid dot in the person's color, for dense rows and legends. */
export function MemberDot({ colorIndex, className }: { colorIndex: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('inline-block size-2 shrink-0 rounded-full', memberColorClasses(colorIndex).solid, className)}
    />
  );
}
