'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@topsprep/ui';
import type { SessionRole } from '@topsprep/ui/session';
import { useState } from 'react';
import { AdminRoleProvider } from './_components/AdminRoleProvider';
import { PebbleToast } from './_components/PebbleToast';

/**
 * @description Root client-side providers for the Admin app: a `QueryClient` (used for
 * `useMutation` rollback/toast handling — see `docs/CONVENTIONS.md`) and the shared `ToastProvider`
 * rendering Pebble-styled cards (`PebbleToast`) that every mutation handler reports success/failure through,
 * and the signed-in role (`AdminRoleProvider`, seeded from the request cookie in `layout.tsx`).
 */
export function Providers({
  initialRole,
  children,
}: {
  initialRole: SessionRole | null;
  children: React.ReactNode;
}): React.JSX.Element {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AdminRoleProvider initialRole={initialRole}>
        <ToastProvider toastComponent={PebbleToast}>{children}</ToastProvider>
      </AdminRoleProvider>
    </QueryClientProvider>
  );
}
