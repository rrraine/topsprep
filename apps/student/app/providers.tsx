'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@topsprep/ui';
import { useState } from 'react';

/**
 * @description Root client-side providers for the Student app: a `QueryClient` (Mock Exam's
 * attempt fetch and save/flag/submit mutations run through this — see `docs/CONVENTIONS.md`) and
 * the shared `ToastProvider` (Figma 481:132) that mutation handlers report success/failure
 * through.
 */
export function Providers({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider brand="pebble">{children}</ToastProvider>
    </QueryClientProvider>
  );
}
