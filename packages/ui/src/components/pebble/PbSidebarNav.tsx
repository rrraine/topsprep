export interface PbSidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  /** Renders a 1px divider above this item (prototype's `nav` list: `sep: k === 'settings'` —
   *  Settings sits below a separator, Standards §G). */
  sep?: boolean;
}

export interface PbSidebarNavProps {
  items: PbSidebarNavItem[];
  activeId: string;
  collapsed: boolean;
  onNavigate: (id: string) => void;
}

/**
 * @description Pebble sidebar nav list (prototype's `isApp` aside, `nav` rows): 46px pill rows,
 * transparent by default, `green-50` fill + bold weight when active (prototype: `bg: ... ===
 * k ? 'var(--pb-green-50)' : 'transparent'`), `surface-3` on hover. An item with `sep` gets a 1px
 * divider above it (Settings, below the other items — Standards app-shell §G). Collapsed mode
 * centers the icon and hides the label.
 * @param props - Nav items, the active id, collapsed state, and a navigate callback.
 */
export function PbSidebarNav({
  items,
  activeId,
  collapsed,
  onNavigate,
}: PbSidebarNavProps): React.JSX.Element {
  return (
    <nav className="flex flex-col gap-1.5">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <span key={item.id} className="flex flex-col gap-1.5">
            {item.sep ? <span aria-hidden="true" className="my-1 h-px bg-pb-border" /> : null}
            <button
              type="button"
              aria-current={active ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              onClick={() => onNavigate(item.id)}
              className={`flex h-[46px] items-center gap-3 rounded-full border border-transparent px-2 text-[13px] text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 ${
                collapsed ? 'justify-center' : 'justify-start'
              } ${active ? 'bg-pb-green-50 font-bold' : 'font-medium'}`}
            >
              <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full">
                <span className="size-5">{item.icon}</span>
              </span>
              {collapsed ? null : <span className="truncate">{item.label}</span>}
            </button>
          </span>
        );
      })}
    </nav>
  );
}
