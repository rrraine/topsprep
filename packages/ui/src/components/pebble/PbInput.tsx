'use client';

import { useId } from 'react';
import { LockIcon } from '../icons/LockIcon';

export interface PbInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
  /** Shows a lock glyph inside the field's trailing edge — for a `disabled` field that's locked
   *  behind an Edit toggle rather than permanently read-only. */
  locked?: boolean;
}

/**
 * @description Pebble pill text input (Standards §6.2): 48px tall, pill radius, label above with
 * a 14px left indent so it lines up with the field text, and an `role="alert"` error message
 * below that also sets `aria-invalid` on the input. The global `:focus-visible` ring (pebble.css)
 * supplies the focus indicator — Standards §9's resolution of the §6.2/§9 wording difference
 * (inconsistency log #22) — on top of the border color change below.
 * @param props - Standard input attributes plus `label` and `error`.
 */
export function PbInput({
  label,
  error,
  containerClassName = '',
  className = '',
  id,
  locked = false,
  ...rest
}: PbInputProps): React.JSX.Element {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={containerClassName}>
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block pl-3.5 text-[12px] font-semibold text-pb-ink"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`h-12 w-full rounded-full border bg-pb-surface px-[22px] text-[13px] text-pb-ink transition-colors duration-200 placeholder:text-pb-faint focus:border-pb-ink ${
            error ? 'border-pb-red-600' : 'border-pb-border'
          } ${locked ? 'pr-11' : ''} ${className}`}
          {...rest}
        />
        {locked ? (
          <LockIcon className="pointer-events-none absolute top-1/2 right-[18px] size-3.5 -translate-y-1/2 text-pb-muted" />
        ) : null}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 pl-3.5 text-[12px] text-pb-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
