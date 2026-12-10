import Link, { type LinkProps } from 'next/link';
import type { AnchorHTMLAttributes, ComponentType, ReactNode } from 'react';
import { RiArrowLeftLine } from '@remixicon/react';
import { buttonStyles } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';
import { directionalIconClass } from '@/utils/directional-icon';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

/**
 * BoardUI Button styles on a Next.js <Link>, so in-app navigation keeps
 * client-side routing and prefetching (BoardUI's ButtonLink is a plain <a>).
 */
export function LinkButton({
  variant = 'primary',
  size = 'medium',
  leadingIcon: Leading,
  trailingIcon: Trailing,
  iconOnly = false,
  className,
  children,
  ...props
}: LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps | 'children'> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'medium' | 'small' | 'xs';
    leadingIcon?: IconComponent;
    trailingIcon?: IconComponent;
    iconOnly?: boolean;
    children?: ReactNode;
  }) {
  return (
    <Link
      className={cx(
        buttonStyles.base,
        buttonStyles.size[size],
        buttonStyles.variant[variant],
        iconOnly && buttonStyles.iconOnlySize[size],
        className,
      )}
      {...props}
    >
      {Leading ? <Leading className={cx(buttonStyles.icon[size], directionalIconClass(Leading))} aria-hidden /> : null}
      {!iconOnly && children !== undefined && children !== null ? (
        <span className={buttonStyles.label[size]}>{children}</span>
      ) : null}
      {!iconOnly && Trailing ? (
        <Trailing className={cx(buttonStyles.icon[size], directionalIconClass(Trailing))} aria-hidden />
      ) : null}
    </Link>
  );
}

/** Quiet "← Back to …" text link used above page titles. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={cx(
        'group inline-flex w-fit items-center gap-1 rounded-md text-body-medium text-text-secondary transition-colors',
        'outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring',
      )}
    >
      <RiArrowLeftLine
        aria-hidden
        className={cx('size-4 transition-transform group-hover:-translate-x-0.5', directionalIconClass(RiArrowLeftLine))}
      />
      {children}
    </Link>
  );
}
