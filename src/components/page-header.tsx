import type { ReactNode } from 'react';
import { BackLink } from '@/components/ui/link-button';

export function PageHeader({
  backHref,
  backLabel,
  title,
  description,
  eyebrow,
  actions,
  children,
}: {
  backHref?: string;
  backLabel?: string;
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {backHref && backLabel ? (
        <div>
          <BackLink href={backHref}>{backLabel}</BackLink>
        </div>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow ? <div className="mb-1.5">{eyebrow}</div> : null}
          <h1 className="text-title-1-semibold text-text-primary sm:text-display-4-semibold">{title}</h1>
          {description ? (
            <p className="mt-1 max-w-2xl text-body-regular text-text-secondary">{description}</p>
          ) : null}
          {children}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
