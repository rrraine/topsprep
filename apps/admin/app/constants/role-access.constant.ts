import type { SessionRole } from '@topsprep/ui/session';

/** The two roles that use the Admin app. Students are sent to the Student app instead. */
export type AdminAppRole = Extract<SessionRole, 'admin' | 'reviewer'>;

/** What each role is called in the UI, e.g. in the profile menu. */
export const ADMIN_APP_ROLE_LABEL: Record<AdminAppRole, string> = {
  admin: 'Administrator',
  reviewer: 'Admin reviewer',
};

/** Where each role lands after signing in, and where it's sent from a page it can't open. */
export const ROLE_HOME: Record<AdminAppRole, string> = {
  admin: '/dashboard',
  reviewer: '/review-queue',
};

const BOTH: AdminAppRole[] = ['admin', 'reviewer'];

/**
 * Which roles may open each page (and everything under it, e.g. `/user-management/:id`). The one
 * list behind both `proxy.ts` and the sidebar, so a page can never be in one and not the other.
 * A path not listed here is admin-only. The Admin reviewer sees a trimmed dashboard (no student
 * registrations, growth or sessions) and Content Bank without Delete, but the page rules
 * themselves live here.
 *
 * This only decides what the UI shows. The API enforces the same rules per route, so a hidden
 * page's data is refused even if someone calls the endpoint directly.
 */
export const ROUTE_ACCESS: { path: string; roles: AdminAppRole[] }[] = [
  { path: '/dashboard', roles: BOTH },
  { path: '/content-bank', roles: BOTH },
  { path: '/review-queue', roles: BOTH },
  { path: '/profile', roles: BOTH },
  // Dev-only role switch (404s in production), so either role can switch back.
  { path: '/preview', roles: BOTH },
  { path: '/user-management', roles: ['admin'] },
];

/**
 * @description Whether `role` may open `href`. Matches a listed path exactly or as a parent
 * (`/user-management` covers `/user-management/123`), ignores any `?query`, and treats unlisted
 * paths as admin-only.
 * @param role - The signed-in Admin app role.
 * @param href - A pathname or link, e.g. `/profile?tab=settings`.
 */
export function canAccessPath(role: AdminAppRole, href: string): boolean {
  const pathname = href.split(/[?#]/)[0] || '/';
  const rule = ROUTE_ACCESS.find(
    (entry) => pathname === entry.path || pathname.startsWith(`${entry.path}/`),
  );
  return rule ? rule.roles.includes(role) : role === 'admin';
}
