import type { PebbleIconName } from '../_components/brand/PebbleIcon';

/** Where the account/settings screen lives. Its tab comes from `?tab=` (see `SETTINGS_TABS`). */
export const SETTINGS_PATH = '/profile';

export type AdminNavId =
  'dashboard' | 'content-bank' | 'review-queue' | 'user-management' | 'settings';

export interface AdminNavItem {
  id: AdminNavId;
  label: string;
  icon: PebbleIconName;
  href: string;
}

/**
 * Sidebar order. Settings opens the account screen on its Settings tab and stays highlighted on
 * every tab of that screen; the profile menu also links to each tab directly. Each role only sees
 * the items `canAccessPath` (`role-access.constant.ts`) allows, the same list the route guard uses.
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home', href: '/dashboard' },
  { id: 'content-bank', label: 'Content Bank', icon: 'lib', href: '/content-bank' },
  { id: 'review-queue', label: 'Review queue', icon: 'plan', href: '/review-queue' },
  { id: 'user-management', label: 'User Management', icon: 'users', href: '/user-management' },
  { id: 'settings', label: 'Settings', icon: 'gear', href: `${SETTINGS_PATH}?tab=settings` },
];

export type SettingsTabId = 'profile' | 'privacy' | 'settings';

export interface SettingsTab {
  id: SettingsTabId;
  label: string;
  icon: PebbleIconName;
  /** Page subtitle while this tab is open. */
  description: string;
}

/** Tabs on the account screen, in nav order. Also listed in the header's profile menu. */
export const SETTINGS_TABS: SettingsTab[] = [
  {
    id: 'profile',
    label: 'Profile',
    icon: 'user',
    description: 'Your personal details and sign-in.',
  },
  { id: 'privacy', label: 'Privacy', icon: 'sec', description: 'Keep your account secure.' },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'gear',
    description: 'Notifications and how Pebble looks.',
  },
];

/**
 * @description Link to one tab of the account screen.
 * @param tab - The tab to open.
 */
export function settingsHref(tab: SettingsTabId): string {
  return tab === 'profile' ? SETTINGS_PATH : `${SETTINGS_PATH}?tab=${tab}`;
}
