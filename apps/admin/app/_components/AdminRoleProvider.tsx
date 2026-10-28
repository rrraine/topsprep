'use client';

import { getSessionRole, isStaffRole, type SessionRole } from '@topsprep/ui/session';
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { AdminAppRole } from '../constants/role-access.constant';

const InitialRoleContext = createContext<SessionRole | null>(null);

// The cookie only changes on sign-in/out, which always navigates; every page's shell re-reads it
// on mount, so there's nothing to subscribe to.
const subscribe = (): (() => void) => () => {};

function readAdminAppRole(): AdminAppRole | null {
  const role = getSessionRole();
  return isStaffRole(role) ? role : null;
}

/**
 * @description Hands the role read from the request cookie (in `layout.tsx`) to `useAdminRole`,
 * so the server render and hydration already show the right sidebar, with no admin-menu flash for
 * an Admin reviewer.
 */
export function AdminRoleProvider({
  initialRole,
  children,
}: {
  initialRole: SessionRole | null;
  children: ReactNode;
}): React.JSX.Element {
  return <InitialRoleContext.Provider value={initialRole}>{children}</InitialRoleContext.Provider>;
}

/**
 * @description The signed-in Admin app role. On the server and during hydration it's the role
 * from the request; after that it's read from the cookie, so a client-side navigation right after
 * sign-in (which doesn't re-render the root layout) still sees the new role. Falls back to
 * `reviewer`, the role with fewer pages, if no staff role is found: the route guard keeps
 * signed-out visitors off these pages, so that only happens if the cookie is cleared mid-session.
 */
export function useAdminRole(): AdminAppRole {
  const initialRole = useContext(InitialRoleContext);
  const role = useSyncExternalStore(subscribe, readAdminAppRole, () =>
    isStaffRole(initialRole) ? initialRole : null,
  );
  return role ?? 'reviewer';
}
