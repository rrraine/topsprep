import type { ReactNode } from 'react';

export interface FieldInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  /** Rendered inside the field, right-aligned — e.g. a show/hide-password toggle button. */
  endAdornment?: ReactNode;
}

/**
 * @description Labeled text/email/password input matching the Figma field style (bordered box,
 * optional red required-asterisk, optional right-aligned adornment for things like a
 * password-visibility toggle).
 * @param props - The field's label, value, change handler, and optional type/placeholder/
 * required/adornment.
 */
export function FieldInput({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
  endAdornment,
}: FieldInputProps): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-[#4a5565]">
        {label}
        {required ? <span className="text-[#ff6467]"> *</span> : null}
      </span>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`h-[37px] w-full rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none ${
            endAdornment ? 'pr-9' : ''
          }`}
        />
        {endAdornment ? (
          <div className="absolute top-1/2 right-2.5 -translate-y-1/2">{endAdornment}</div>
        ) : null}
      </div>
    </label>
  );
}
