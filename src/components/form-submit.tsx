'use client';

import type { ComponentType } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/base/buttons/button';
import { Spinner } from '@/components/base/spinner/spinner';
import { cx } from '@/utils/cx';

type FormSubmitProps = {
  children: React.ReactNode;
  pendingText?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'medium' | 'small';
  leadingIcon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  fullWidth?: boolean;
  className?: string;
};

export function FormSubmit({
  children,
  pendingText = 'Saving...',
  variant = 'primary',
  size = 'medium',
  leadingIcon,
  fullWidth = false,
  className,
}: FormSubmitProps) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      disabled={pending}
      aria-busy={pending}
      leadingIcon={pending ? undefined : leadingIcon}
      className={cx(fullWidth && 'w-full', className)}
    >
      <span className="inline-flex items-center gap-2">
        {pending ? <Spinner size="xs" aria-hidden className="text-current" /> : null}
        {pending ? pendingText : children}
      </span>
    </Button>
  );
}
