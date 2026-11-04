import { CheckIcon } from './icons/CheckIcon';

export interface CheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}

/**
 * @description Custom-styled checkbox: a green filled, rounded-square box with an ink checkmark
 * when checked, an empty gray-bordered box otherwise. Wraps a visually-hidden native `<input>` so
 * keyboard navigation, focus rings, and screen readers all work as they would for any checkbox —
 * only the visual box is custom.
 * @param props - Checked state, change handler, the label text, and an optional disabled state
 * (used by column-visibility/filter popovers to enforce a minimum-selection floor).
 */
export function Checkbox({
  checked,
  onChange,
  label,
  disabled = false,
}: CheckboxProps): React.JSX.Element {
  return (
    <label
      className={`flex items-center gap-2.5 text-sm text-pb-ink ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="peer sr-only"
      />
      <span
        className={`flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px] transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-pb-ink peer-focus-visible:ring-offset-1 ${
          checked ? 'border-pb-ink bg-pb-green-500' : 'border-pb-border-strong bg-pb-surface'
        }`}
      >
        {checked ? <CheckIcon className="size-3 text-pb-ink" /> : null}
      </span>
      {label}
    </label>
  );
}
