'use client';

import { useState, type ReactNode } from 'react';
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
  toggleClassName?: string;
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
  toggleClassName = 'absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[#99a1af] hover:text-[#4a5565]',
}: PasswordFieldProps): React.JSX.Element {
  const [visible, setVisible] = useState(false);

  return (
    <label htmlFor={id} className="flex flex-col gap-1.5">
      <span className={labelClassName}>{label}</span>
      <span className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          placeholder={placeholder}
          className={`${inputClassName} pr-11`}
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
    </label>
  );
}
