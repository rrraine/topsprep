'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@topsprep/ui';
import { useState } from 'react';

/**
 * @description Root client-side providers for the Admin app: a `QueryClient` (used for
 * `useMutation` rollback/toast handling — see `docs/CONVENTIONS.md`) and the shared `ToastProvider`
 * (Figma 481:132) that every mutation handler reports success/failure through.
 */
export function Providers({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
