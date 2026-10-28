'use client';

import { EyeIcon, EyeOffIcon, PB_INPUT } from '@topsprep/ui';
import { useState } from 'react';

export interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
}

/**
 * @description Pebble pill password input with the inline 30px show/hide button inset 9px from
 * the right edge (Standards §6.2). The button keeps a 44px hit area.
 * @param props - Field id, value and change handler, plus optional validation wiring.
 */
export function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  invalid = false,
  describedBy,
  required = false,
}: PasswordInputProps): React.JSX.Element {
  const [visible, setVisible] = useState(false);
  const label = `${visible ? 'Hide' : 'Show'} password`;

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`${PB_INPUT} pr-16`}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={label}
        title={label}
        className="pb-hit absolute top-[9px] right-[9px] flex size-[30px] items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
      >
        {visible ? <EyeIcon className="size-[18px]" /> : <EyeOffIcon className="size-[18px]" />}
      </button>
    </div>
  );
}
