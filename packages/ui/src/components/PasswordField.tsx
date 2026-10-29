import { useId, useState, type ReactNode } from 'react';
import { EyeIcon } from './icons/EyeIcon';
import { EyeOffIcon } from './icons/EyeOffIcon';

export interface PasswordFieldProps {
  id?: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  labelClassName?: string;
  inputClassName?: string;
  /** Swapped in for `inputClassName` while `error` is set (red border, Standards §6.2). Defaults
   * to `inputClassName` unchanged when omitted, so existing callers that don't pass `error` are
   * unaffected. */
  errorInputClassName?: string;
  toggleClassName?: string;
  /** Field-level validation message (Standards §6.2: shown on blur or after a submit attempt,
   * not while still typing — the host component owns that timing). Sets `aria-invalid` and
   * renders a `role="alert"` line under the field. */
  error?: string | null;
  errorTextClassName?: string;
  onBlur?: () => void;
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  required = false,
  placeholder,
  labelClassName = 'text-xs font-semibold text-[#4a5565]',
  inputClassName = 'h-[38px] w-full rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#101828] outline-none focus:border-navy',
  errorInputClassName,
  toggleClassName = 'absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#99a1af] hover:text-[#4a5565]',
  error,
  errorTextClassName = 'text-[#ef4444]',
  onBlur,
}: PasswordFieldProps): React.JSX.Element {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={labelClassName}>
        {label}
      </label>
      <span className="relative">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          required={required}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${error ? (errorInputClassName ?? inputClassName) : inputClassName} pr-11`}
        />
        {/* Show/hide toggle only appears once there's something to reveal. */}
        {value.length > 0 ? (
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className={toggleClassName}
          >
            {visible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
          </button>
        ) : null}
      </span>
      {error ? (
        <p id={errorId} role="alert" className={`text-xs ${errorTextClassName}`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
