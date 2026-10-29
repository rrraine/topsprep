'use client';

import type { NotificationItem } from '@topsprep/types';
import { useState } from 'react';
import { NotificationBell } from '../notifications/NotificationBell';
import { PbA11yGlobalKeys } from './PbA11yGlobalKeys';
import { PbBrandMark, PbWordmark } from './PbBrand';
import { PbIconButton } from './PbIconButton';
import { PbProfileMenu } from './PbProfileMenu';
import { PbSidebarNav, type PbSidebarNavItem } from './PbSidebarNav';

export interface PebbleStudentShellProps {
  navItems: PbSidebarNavItem[];
  activeNavId: string;
  onNavigate: (id: string) => void;
  identity: { name: string; email: string; initials: string };
  dark: boolean;
  onToggleDark: (dark: boolean) => void;
  notificationItems: NotificationItem[];
  onMarkAllNotificationsRead?: () => void;
  onNotificationItemClick?: (item: NotificationItem) => void;
  notificationsHaveError?: boolean;
  onProfileClick?: () => void;
  onLogoutClick?: () => void;
  children: React.ReactNode;
}

/**
 * @description The student app's shell (prototype's `isApp` block): a collapsible sticky sidebar
 * (logo, nav, collapse toggle) and a `<main>` with the dotted-grid background, the floating
 * notification bell + profile menu (Standards §4.2: `top:40px`, bell `right:92px`, profile
 * `right:32px`), and a `container-xl` (1280px) content column. Every student page renders inside
 * this instead of repeating sidebar/bell/logout wiring itself.
 * @param props - Nav data/active id, identity, dark-mode state, notification data, and the
 * profile/logout callbacks.
 */
export function PebbleStudentShell({
  navItems,
  activeNavId,
  onNavigate,
  identity,
  dark,
  onToggleDark,
  notificationItems,
  onMarkAllNotificationsRead,
  onNotificationItemClick,
  notificationsHaveError = false,
  onProfileClick,
  onLogoutClick,
  children,
}: PebbleStudentShellProps): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen bg-pb-surface">
      <PbA11yGlobalKeys />

      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col gap-7 overflow-y-auto border-r border-pb-divider bg-pb-surface py-7 transition-[width] duration-200 print:hidden ${
          collapsed ? 'w-[88px] px-3' : 'w-[240px] px-5'
        }`}
      >
        <div className={`flex items-center gap-2.5 ${collapsed ? 'justify-center px-0' : 'px-1'}`}>
          <PbBrandMark size={30} />
          {collapsed ? null : <PbWordmark className="flex-1 text-[18px]" />}
        </div>

        <div aria-hidden="true" className="h-px shrink-0 bg-pb-border" />

        <PbSidebarNav
          items={navItems}
          activeId={activeNavId}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />

        <div className="flex-1" />

        <PbIconButton
          size={30}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setCollapsed((prev) => !prev)}
          className={collapsed ? 'self-center' : 'self-end'}
        >
          <svg
            viewBox="0 0 24 24"
            className={`size-3.5 transition-transform duration-200 ${collapsed ? 'rotate-180' : ''}`}
          >
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </PbIconButton>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-hidden px-8 pt-12 pb-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage: 'radial-gradient(var(--pb-ink) 1.2px, transparent 1.7px)',
            backgroundSize: '26px 26px',
            backgroundPosition: '13px 13px',
          }}
        />

        <div className="absolute top-10 right-[92px] z-[2] print:hidden">
          <NotificationBell
            items={notificationItems}
            onMarkAllRead={onMarkAllNotificationsRead}
            onItemClick={onNotificationItemClick}
            hasError={notificationsHaveError}
            variant="pebble"
          />
        </div>

        <div className="absolute top-10 right-8 z-[2] print:hidden">
          <PbProfileMenu
            name={identity.name}
            email={identity.email}
            initials={identity.initials}
            dark={dark}
            onToggleDark={onToggleDark}
            onProfileClick={onProfileClick}
            onLogoutClick={onLogoutClick}
          />
        </div>

        <div className="relative mx-auto max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
