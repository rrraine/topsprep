'use client';

import {
  PEBBLE_STUDENT_NAV_ITEMS,
  useSessionIdentity,
  type PebbleStudentShellProps,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, deriveSidebarIdentity } from '@topsprep/ui/session';
import { useRouter } from 'next/navigation';
import { STUDENT_NAV_ROUTES } from '../../app/constants/dashboard.constant';
import { logout } from '../auth-api';
import { useNotificationsOverview } from './use-notifications-overview';
import { useTheme } from './use-theme';

export type StudentShellProps = Omit<PebbleStudentShellProps, 'children'>;

/**
 * @description Builds every prop `PebbleStudentShell` needs — nav, identity, dark mode,
 * notifications, profile/logout — in one place, so each page just calls this with its active nav
 * id instead of repeating the sidebar/bell/logout wiring that used to live in every page (see the
 * plan's Phase 1.4 note; `apps/student/app/concepts/page.tsx` was the pre-rebrand pattern this
 * replaces).
 * @param activeNavId - Which `PEBBLE_STUDENT_NAV_ITEMS` entry is active, e.g. `'home'`.
 */
export function useStudentShellProps(activeNavId: string): StudentShellProps {
  const router = useRouter();
  const sessionIdentity = useSessionIdentity();
  const sidebarIdentity = deriveSidebarIdentity(sessionIdentity, 'Student');
  const { dark, setDark } = useTheme();
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();

  const handleNavigate = (id: string): void => {
    const route = STUDENT_NAV_ROUTES[id];
    if (route) router.push(route);
  };

  const handleLogoutClick = async (): Promise<void> => {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
  };

  return {
    navItems: PEBBLE_STUDENT_NAV_ITEMS,
    activeNavId,
    onNavigate: handleNavigate,
    identity: {
      name: sidebarIdentity.name,
      email: sessionIdentity?.email ?? '',
      initials: sidebarIdentity.initials,
    },
    dark,
    onToggleDark: setDark,
    notificationItems: notifications.items,
    onMarkAllNotificationsRead: markAllRead,
    onNotificationItemClick: openNotification,
    notificationsHaveError: Boolean(notificationsError),
    onProfileTabClick: (tab) => router.push(`/account/${tab}`),
    onLogoutClick: handleLogoutClick,
  };
}
