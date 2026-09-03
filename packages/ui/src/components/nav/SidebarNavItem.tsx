export interface SidebarNavItemData {
  id: string;
  label: string;
  icon: React.ReactNode;
}

export interface SidebarNavItemProps {
  item: SidebarNavItemData;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}

/**
 * @description A single sidebar nav row. Active state renders as a solid pale-gold pill with
 * bold dark text (matches the Student wireframe's "Home" state — used for both apps per product
 * decision, since the Admin mockup's subtler active style was a one-off inconsistency). Collapsed
 * state hides the label and centers the icon for an icon-only rail.
 * @param props - The nav item's data, active/collapsed state, and click handler.
 */
export function SidebarNavItem({
  item,
  active,
  collapsed,
  onClick,
}: SidebarNavItemProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm transition-colors duration-150 ${
        collapsed ? 'justify-center' : ''
      } ${
        active
          ? 'bg-gold/40 font-semibold text-[#101828]'
          : 'text-[#6a7282] hover:bg-[#f3f4f6] hover:text-[#101828]'
      }`}
    >
      <span
        className={`flex size-5 shrink-0 items-center justify-center ${active ? 'text-gold' : ''}`}
      >
        {item.icon}
      </span>
      {collapsed ? null : <span className="truncate">{item.label}</span>}
    </button>
  );
}
