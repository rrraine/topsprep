import { SearchIcon } from '../icons/SearchIcon';

export interface SidebarSearchInputProps {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
}

/**
 * @description Search box shown under the sidebar header. Student-only per the wireframes —
 * the Admin sidebar has no search box.
 * @param props - Placeholder copy and controlled value/change handler.
 */
export function SidebarSearchInput({
  placeholder = 'Search...',
  value,
  onChange,
}: SidebarSearchInputProps): React.JSX.Element {
  return (
    <div className="px-3 pb-4">
      <div className="flex h-9 items-center gap-2 rounded-lg bg-[#f3f4f6] px-3">
        <SearchIcon className="size-4 shrink-0 text-[#99a1af]" />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm text-[#101828] placeholder:text-[#99a1af] focus:outline-none"
        />
      </div>
    </div>
  );
}
