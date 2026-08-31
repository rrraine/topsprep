import { SidebarNavItem, type SidebarNavItemData } from './SidebarNavItem';

export interface SidebarNavGroupData {
  /** Optional section label, e.g. "Study" — omit for a flat list like the Admin sidebar. */
  label?: string;
  items: SidebarNavItemData[];
}

export interface SidebarNavGroupProps {
  group: SidebarNavGroupData;
  activeItemId: string;
  collapsed: boolean;
  onNavigate: (id: string) => void;
}

/**
 * @description Renders one nav section: an optional uppercase group label followed by its items.
 * @param props - The group's data, current active item, collapsed state, and navigate handler.
 */
export function SidebarNavGroup({
  group,
  activeItemId,
  collapsed,
  onNavigate,
}: SidebarNavGroupProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      {group.label && !collapsed ? (
        <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#99a1af] uppercase">
          {group.label}
        </p>
      ) : null}
      {group.items.map((item) => (
        <SidebarNavItem
          key={item.id}
          item={item}
          active={item.id === activeItemId}
          collapsed={collapsed}
          onClick={() => onNavigate(item.id)}
        />
      ))}
    </div>
  );
}
