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
      <span className="pl-3.5 text-xs font-semibold text-pb-ink">
        {label}
        {required ? <span className="text-pb-red-600"> *</span> : null}
      </span>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`h-11 w-full rounded-full border border-pb-border bg-pb-surface px-[18px] text-[13px] text-pb-ink outline-none transition-[border-color] duration-200 placeholder:text-pb-faint focus:border-pb-ink ${
            endAdornment ? 'pr-12' : ''
          }`}
        />
        {endAdornment ? (
          <div className="absolute top-1/2 right-3 -translate-y-1/2">{endAdornment}</div>
        ) : null}
      </div>
    </label>
  );
}
