'use client';

import { PB_BUTTON_BASE, PB_BUTTON_SIZE, PB_BUTTON_VARIANT } from '@topsprep/ui';
import { getAccessToken } from '@topsprep/ui/auth-token';
import { setSessionCookie } from '@topsprep/ui/session';
import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';
import {
  ADMIN_APP_ROLE_LABEL,
  ROLE_HOME,
  type AdminAppRole,
} from '../../../constants/role-access.constant';

/**
 * @description Switches this browser to the `role` view and opens its home page: sets the
 * session cookie, then reloads so the server reads the new role. The sign-in token isn't touched,
 * so it needs an admin already signed in; otherwise it points to the sign-in screen instead.
 */
export function PreviewRoleSwitch({ role }: { role: AdminAppRole }): React.JSX.Element {
  // `sessionStorage` isn't there on the server, so the server render assumes signed in and the
  // browser corrects it right after.
  const signedIn = useSyncExternalStore(
    () => () => {},
    () => getAccessToken() !== null,
    () => true,
  );

  useEffect(() => {
    // Check the token itself, not `signedIn`: while hydrating, that still holds the server's
    // "signed in" guess, which would switch the role and redirect for someone who isn't.
    if (!getAccessToken()) return;
    setSessionCookie(role);
    window.location.replace(ROLE_HOME[role]);
  }, [role]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-pb-surface px-4 text-center">
      {!signedIn ? (
        <div className="flex max-w-sm flex-col items-center gap-4">
          <p className="text-sm font-semibold text-pb-ink">Sign in as an admin first.</p>
          <p className="text-xs text-pb-muted">
            The preview changes which pages you see. It doesn&apos;t sign you in.
          </p>
          <Link
            href="/"
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.primary}`}
          >
            Go to sign in
          </Link>
        </div>
      ) : (
        <p role="status" className="text-sm text-pb-muted">
          Opening the {ADMIN_APP_ROLE_LABEL[role]} view…
        </p>
      )}
    </main>
  );
}
