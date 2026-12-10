import type { ComponentType, ReactNode } from 'react';
import {
  RiAlertLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiInformationLine,
} from '@remixicon/react';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

/** BoardUI panel: rounded-3xl card on the primary surface with a hairline border. */
export function Card({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div' | 'form';
}) {
  return (
    <Tag
      className={cx(
        'rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6',
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Title row for a card, with an optional icon, description and trailing actions. */
export function CardHeader({
  title,
  description,
  icon: Icon,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: IconComponent;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
            <Icon className="size-5 text-foreground-icon-primary" aria-hidden />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-title-3-semibold text-text-primary">{title}</h2>
          {description ? <p className="mt-0.5 text-body-regular text-text-secondary">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** A quieter inset block inside a card (secondary surface). */
export function Inset({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-2xl bg-background-secondary-default p-4', className)}>
      {children}
    </div>
  );
}

const ALERT_TONES = {
  error: {
    className: 'bg-notification-error-background text-notification-error-foreground',
    icon: RiErrorWarningLine,
    role: 'alert' as const,
  },
  success: {
    className: 'bg-notification-success-background text-notification-success-foreground',
    icon: RiCheckboxCircleLine,
    role: 'status' as const,
  },
  warning: {
    className: 'bg-status-yellow-background text-status-yellow-text',
    icon: RiAlertLine,
    role: 'status' as const,
  },
  info: {
    className: 'bg-notification-information-background text-notification-information-foreground',
    icon: RiInformationLine,
    role: 'status' as const,
  },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: keyof typeof ALERT_TONES;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const config = ALERT_TONES[tone];
  const Icon = config.icon;
  return (
    <div role={config.role} className={cx('flex items-start gap-2.5 rounded-xl px-3 py-2.5', config.className, className)}>
      <Icon className="mt-px size-[18px] shrink-0" aria-hidden />
      <div className="min-w-0 text-body-medium">
        {title ? <p className="text-body-semibold">{title}</p> : null}
        {children ? <div className={cx(title && 'mt-0.5 text-body-regular')}>{children}</div> : null}
      </div>
    </div>
  );
}

/** Dashed placeholder for an empty list. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: IconComponent;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex flex-col items-center rounded-2xl border border-dashed border-border-button-default px-6 py-8 text-center',
        className,
      )}
    >
      {Icon ? (
        <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-background-secondary-default">
          <Icon className="size-5 text-foreground-icon-secondary" aria-hidden />
        </span>
      ) : null}
      <p className="text-headline-semibold text-text-primary">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-body-regular text-text-secondary">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** KPI tile modelled on BoardUI's plain Stat Card, without the delta chip. */
export function StatTile({
  icon: Icon,
  label,
  value,
  footer,
  className,
}: {
  icon: IconComponent;
  label: ReactNode;
  value: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex min-h-[124px] min-w-0 flex-col items-start justify-between gap-3 rounded-2xl bg-background-secondary-default p-4',
        className,
      )}
    >
      <span className="flex items-center rounded-md bg-stat-card-icon-background p-1.5">
        <Icon className="size-5 shrink-0 text-foreground-icon-primary" aria-hidden />
      </span>
      <div className="flex w-full flex-col gap-0.5">
        <p className="text-body-medium text-text-secondary">{label}</p>
        <div className="text-title-1-medium tabular-nums text-text-primary">{value}</div>
        {footer ? <div className="text-caption-1-medium text-text-tertiary">{footer}</div> : null}
      </div>
    </div>
  );
}

/** Label / value pair for detail grids. */
export function DetailItem({
  label,
  children,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col gap-0.5', className)}>
      <dt className="text-caption-1-medium text-text-secondary">{label}</dt>
      <dd className="text-body-semibold text-text-primary">{children}</dd>
    </div>
  );
}

/** Small coloured pill for an expense event; the colour comes from user data. */
export function EventTag({
  name,
  color,
  className,
}: {
  name: ReactNode;
  color: string;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full bg-background-secondary-default px-2 py-0.5 text-caption-1-medium text-text-secondary',
        className,
      )}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {name}
    </span>
  );
}
