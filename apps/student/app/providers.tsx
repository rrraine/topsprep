'use client';

import { ToastProvider } from '@topsprep/ui';

/**
 * @description Root client-side providers for the Student app: the shared `ToastProvider` (Figma
 * 481:132) that mutation handlers report success/failure through.
 */
export function Providers({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <ToastProvider>{children}</ToastProvider>;
}
