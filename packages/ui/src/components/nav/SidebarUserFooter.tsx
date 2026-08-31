import { ChevronDownIcon } from '../icons/ChevronDownIcon';

export interface SidebarUserFooterData {
  name: string;
  subtitle: string;
  initials: string;
}

export interface SidebarUserFooterProps {
  user: SidebarUserFooterData;
  collapsed: boolean;
  onClick?: () => void;
}

/**
 * @description Bottom-pinned user card shared by both apps: initials avatar, name, subtitle
 * (e.g. "BSCS 3-A" for students, "Administrator" for admins), and a dropdown chevron. Collapsed
 * state shows only the avatar, centered.
 * @param props - User data, collapsed state, and an optional click handler for opening an
 * account menu (not built yet — this is a scaffold).
 */
export function SidebarUserFooter({
  user,
  collapsed,
  onClick,
}: SidebarUserFooterProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2.5 border-t border-[#f3f4f6] px-3 py-3.5 transition-colors hover:bg-[#f9fafb] ${
        collapsed ? 'justify-center' : ''
      }`}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold/30 text-xs font-bold text-[#a3720f]">
        {user.initials}
      </span>
      {collapsed ? null : (
        <>
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <p className="truncate text-sm font-semibold text-[#101828]">{user.name}</p>
            <p className="truncate text-xs text-[#99a1af]">{user.subtitle}</p>
          </div>
          <ChevronDownIcon className="size-4 shrink-0 text-[#99a1af]" />
        </>
      )}
    </button>
  );
}
