import { ChevronDownIcon } from './icons/ChevronDownIcon';

export interface FieldSelectProps<Value extends string> {
  label: string;
  value: Value;
  options: { value: Value; label: string }[];
  onChange: (value: Value) => void;
  required?: boolean;
}

/**
 * @description Labeled native `<select>` styled to match the Figma "Dropdown" component
 * (bordered box, chevron icon) — shared by the Add Question and Add User modals rather than each
 * reimplementing the same label/border/chevron markup.
 * @param props - The field's label, current value, options, change handler, and whether to show
 * the required-field asterisk.
 */
export function FieldSelect<Value extends string>({
  label,
  value,
  options,
  onChange,
  required = false,
}: FieldSelectProps<Value>): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-[#4a5565]">
        {label}
        {required ? <span className="text-[#ff6467]"> *</span> : null}
      </span>
      <div className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value as Value)}
          className="h-[35px] w-full appearance-none rounded-lg border border-[#e5e7eb] bg-white pr-8 pl-3 text-sm text-[#111827] focus:outline-none"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-3 -translate-y-1/2 text-[#6a7282]" />
      </div>
    </label>
  );
}
