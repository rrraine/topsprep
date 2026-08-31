'use client';

import { useState } from 'react';
import { SidebarHeader } from './SidebarHeader';
import { SidebarNavGroup, type SidebarNavGroupData } from './SidebarNavGroup';
import { SidebarSearchInput } from './SidebarSearchInput';
import { SidebarUserFooter, type SidebarUserFooterData } from './SidebarUserFooter';

export type AppSidebarRole = 'student' | 'admin';

export interface AppSidebarProps {
  role: AppSidebarRole;
  logoLabel?: string;
  navGroups: SidebarNavGroupData[];
  activeItemId: string;
  onNavigate: (id: string) => void;
  user: SidebarUserFooterData;
  onUserFooterClick?: () => void;
  /** Student only — ignored when `role` is "admin", per the wireframes. */
  searchPlaceholder?: string;
  onSearchChange?: (value: string) => void;
}

/**
 * @description Shared left sidebar/app shell nav for both the Student and Admin apps. Renders
 * role-specific chrome (the "Admin" badge and no search box for admin, search box for student)
 * around a common structure: header with logo + collapse toggle, nav groups, and a bottom-pinned
 * user footer. Nav items and active state are fully controlled by the host app — this component
 * doesn't do any routing itself, it just calls `onNavigate(id)` and expects the caller to update
 * `activeItemId` (typically from `usePathname()`) and push the route.
 *
 * This is a scaffold: it renders the shell correctly and supports collapse/expand, but doesn't
 * wire in real search behavior, account-menu contents, or notification state — those are
 * follow-up work.
 * @param props - Role, nav data, active item, and the callbacks the host app wires up.
 */
export function AppSidebar({
  role,
  logoLabel = 'TOPSPREP',
  navGroups,
  activeItemId,
  onNavigate,
  user,
  onUserFooterClick,
  searchPlaceholder,
  onSearchChange,
}: AppSidebarProps): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`flex h-screen shrink-0 flex-col border-r border-[#f3f4f6] bg-white transition-[width] duration-200 ${
        collapsed ? 'w-[72px]' : 'w-[220px]'
      }`}
    >
      <SidebarHeader
        logoLabel={logoLabel}
        roleBadge={role === 'admin' ? 'Admin' : undefined}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((prev) => !prev)}
      />

      {role === 'student' && !collapsed ? (
        <SidebarSearchInput placeholder={searchPlaceholder} onChange={onSearchChange} />
      ) : null}

      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-1">
        {navGroups.map((group, index) => (
          <SidebarNavGroup
            key={group.label ?? index}
            group={group}
            activeItemId={activeItemId}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <SidebarUserFooter user={user} collapsed={collapsed} onClick={onUserFooterClick} />
    </aside>
  );
}
