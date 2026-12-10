import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cx } from '@/utils/cx';

/*
 * Native form controls dressed in BoardUI's Input recipe (tertiary fill,
 * inset ring on hover/focus, semantic tokens, Body type).
 *
 * The app's forms post FormData to server actions, restore values through
 * `defaultValue` after a failed submit, and the expense forms read and write
 * fields through the DOM for receipt OCR prefill. Native elements keep all of
 * that intact, while BoardUI's React Aria inputs are used where a form needs
 * none of it.
 */

export const controlClassName = cx(
  'w-full min-w-0 rounded-2lg bg-background-tertiary-default px-3 text-body-regular text-text-primary',
  // In dark mode the tertiary fill equals the card surface; recess fields onto the darker secondary token.
  'dark:bg-background-secondary-default',
  'border-0 outline-none ring-2 ring-inset ring-transparent',
  'transition-[background-color,box-shadow,color] duration-150 ease',
  'placeholder:text-text-tertiary',
  'hover:ring-border-button-hover focus:ring-border-button-active focus:placeholder:text-text-secondary',
  'disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-input-disabled-text disabled:ring-transparent',
  'aria-invalid:bg-background-tertiary-error',
);

export function TextInput({
  className,
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} className={cx(controlClassName, 'h-9', className)} {...props} />;
}

export function TextArea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(controlClassName, 'min-h-20 resize-y py-2', className)} {...props} />;
}

export function SelectInput({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(controlClassName, 'ui-select h-9', className)} {...props}>
      {children}
    </select>
  );
}

export function CheckboxInput({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return <input type="checkbox" className={cx('ui-check', className)} {...props} />;
}

/** Text that labels a field; matches BoardUI's Label. */
export const fieldLabelClassName = 'text-body-medium text-text-primary';

/** Label + control + optional hint, stacked. Renders a <label> so clicks focus the control. */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('flex flex-col gap-1.5', className)}>
      <span className={fieldLabelClassName}>{label}</span>
      {children}
      {hint ? <FieldHint>{hint}</FieldHint> : null}
    </label>
  );
}

export function FieldHint({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('text-caption-1-medium text-text-secondary', className)}>{children}</span>;
}

/** A checkbox row with its label: compact, or as a bordered selectable card. */
export function CheckboxRow({
  children,
  description,
  variant = 'plain',
  className,
  ...inputProps
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'children'> & {
  children: ReactNode;
  description?: ReactNode;
  variant?: 'plain' | 'card';
}) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-2.5 text-body-medium text-text-primary',
        variant === 'card' && [
          'rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 shadow-xs',
          'transition-colors hover:border-border-button-hover',
          'has-checked:border-accent-500 has-checked:bg-background-secondary-default',
        ],
        inputProps.disabled && 'cursor-not-allowed opacity-70',
        className,
      )}
    >
      <CheckboxInput className="mt-0.5" {...inputProps} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span>{children}</span>
        {description ? <span className="text-caption-1-medium text-text-secondary">{description}</span> : null}
      </span>
    </label>
  );
}
