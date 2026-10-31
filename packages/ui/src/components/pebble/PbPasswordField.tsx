'use client';

import { useId, useState } from 'react';
import { EyeIcon } from '../icons/EyeIcon';
import { EyeOffIcon } from '../icons/EyeOffIcon';

export interface PbPasswordFieldProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label?: string;
  error?: string;
  containerClassName?: string;
  /** Controlled visibility — when provided (with `onVisibleChange`), the host drives show/hide
   *  instead of this component's own internal state. Lets a sibling field (e.g. Confirm password)
   *  share one toggle, matching `Pebble v4.dc.html`'s register form (one `{{ pwType }}` for both
   *  Password and Confirm password). Omit both to keep the field uncontrolled, as before. */
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
}

/**
 * @description Pebble password field (Standards §6.2): the same 48px pill as `PbInput`, plus an
 * inline 30px show/hide button inset 9px from the right edge, with extra right padding (64px) so
 * typed text never runs under the button. Visibility state is uncontrolled by default — the host
 * only ever sees `type="password"`/`"text"` through normal input props — but can be controlled via
 * `visible`/`onVisibleChange` so another field can share the same toggle.
 * @param props - Standard input attributes (minus `type`) plus `label`, `error`, and optional
 * controlled-visibility props.
 */
export function PbPasswordField({
  label,
  error,
  containerClassName = '',
  className = '',
  id,
  visible: visibleProp,
  onVisibleChange,
  ...rest
}: PbPasswordFieldProps): React.JSX.Element {
  const [internalVisible, setInternalVisible] = useState(false);
  const visible = visibleProp ?? internalVisible;
  const setVisible = onVisibleChange ?? setInternalVisible;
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
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`h-12 w-full rounded-full border bg-pb-surface pl-[22px] pr-16 text-[13px] text-pb-ink transition-colors duration-200 placeholder:text-pb-faint focus:border-pb-ink ${
            error ? 'border-pb-red-600' : 'border-pb-border'
          } ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
          className="absolute top-1/2 right-[9px] flex size-[30px] -translate-y-1/2 items-center justify-center rounded-full text-pb-faint transition-colors duration-200 hover:bg-pb-surface-3 hover:text-pb-ink"
        >
          {visible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
        </button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 pl-3.5 text-[12px] text-pb-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
