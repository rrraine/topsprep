import { CheckCircleIcon } from '@topsprep/ui';
import type { ReactNode } from 'react';

/** Green "sent / updated" confirmation box used by the forgot- and reset-password screens. */
export function AuthStatusNote({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <p
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-pb-green-200 bg-pb-green-50 p-4 text-[13px] leading-relaxed"
    >
      <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-pb-green-700" />
      <span>{children}</span>
    </p>
  );
}
