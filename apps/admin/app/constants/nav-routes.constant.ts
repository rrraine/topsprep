/**
 * Maps `AppSidebar` nav item ids to their route, for pages that use `usePathname()`/`useRouter()`
 * to drive `activeItemId`/`onNavigate` instead of local state. An id with no entry here (e.g.
 * "user-management", "profile") has no page yet — `onNavigate` no-ops for it rather than routing
 * to a 404.
 */
export const ADMIN_NAV_ROUTES: Partial<Record<string, string>> = {
  dashboard: '/dashboard',
  'content-bank': '/content-bank',
  'user-management': '/user-management',
};
