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
      <span className="pl-3.5 text-xs font-semibold text-pb-ink">
        {label}
        {required ? <span className="text-pb-red-600"> *</span> : null}
      </span>
      <div className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value as Value)}
          className="h-11 w-full cursor-pointer appearance-none rounded-full border border-pb-border bg-pb-surface pr-10 pl-[18px] text-[13px] text-pb-ink outline-none transition-[border-color] duration-200 focus:border-pb-ink"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-3 -translate-y-1/2 text-pb-muted" />
      </div>
    </label>
  );
}
