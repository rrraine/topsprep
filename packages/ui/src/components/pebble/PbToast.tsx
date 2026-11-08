'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { WarningIcon } from '../icons/WarningIcon';
import { XIcon } from '../icons/XIcon';

export type PbToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface PbToastData {
  id: string;
  variant: PbToastVariant;
  message: string;
  exiting?: boolean;
}

export interface PbToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

const AUTO_DISMISS_MS = 5_000;
const FADE_OUT_MS = 180;

// Standards §6.7 only names two toast states — a green check (success) and a red "!" (warning).
// error/info keep the same two-tone treatment so every `useToast`-style call site (including
// `.error()`/`.info()` callers migrating from the legacy toast) still renders something sensible.
const VARIANT_META: Record<
  PbToastVariant,
  { icon: React.ComponentType<{ className?: string }>; iconClass: string }
> = {
  success: { icon: CircleCheckIcon, iconClass: 'text-pb-green-700' },
  error: { icon: WarningIcon, iconClass: 'text-pb-red-600' },
  warning: { icon: WarningIcon, iconClass: 'text-pb-red-600' },
  info: { icon: WarningIcon, iconClass: 'text-pb-muted' },
};

export interface PbToastProps extends PbToastData {
  onDismiss: (id: string) => void;
}

/**
 * @description A single Pebble toast (Standards §6.7): `shadow-pop`, 20px radius, a variant icon,
 * the message, and a manual close. Entrance uses the shared `.pb-toast-in` keyframe from
 * `pebble.css`; exit is a plain opacity fade so it never conflicts with the entrance animation
 * replaying on a fast re-queue.
 */
export function PbToast({
  id,
  variant,
  message,
  exiting,
  onDismiss,
}: PbToastProps): React.JSX.Element {
  const { icon: Icon, iconClass } = VARIANT_META[variant];
  const isAssertive = variant === 'error' || variant === 'warning';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[20px] border border-pb-border bg-pb-surface px-4 py-3 transition-opacity duration-200 ${
        exiting ? 'opacity-0' : 'pb-toast-in'
      }`}
      style={{ boxShadow: 'var(--pb-shadow-pop)' }}
    >
      <Icon className={`size-5 shrink-0 ${iconClass}`} />
      <p className="min-w-0 flex-1 text-[13px] font-medium text-pb-ink">{message}</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => onDismiss(id)}
        className="shrink-0 rounded-full p-1 text-pb-faint transition-colors duration-200 hover:bg-pb-surface-3 hover:text-pb-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}

const PbToastContext = createContext<PbToastApi | null>(null);

let nextPbToastId = 0;

/**
 * @description Pebble toast host (Standards §6.7): bottom-center stack, z-index 70. Same
 * `success`/`error`/`warning`/`info` API shape as the legacy `ToastProvider`/`useToast`, so
 * swapping `apps/student/app/providers.tsx` over to this one is a drop-in rename, not a rewrite
 * of every call site.
 */
export function PbToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [toasts, setToasts] = useState<PbToastData[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((toast) => (toast.id === id ? { ...toast, exiting: true } : toast)),
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, FADE_OUT_MS);
  }, []);

  const show = useCallback(
    (variant: PbToastVariant, message: string) => {
      const id = `pb-toast-${++nextPbToastId}`;
      setToasts((prev) => [...prev, { id, variant, message, exiting: false }]);
      setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const api = useMemo<PbToastApi>(
    () => ({
      success: (message) => show('success', message),
      error: (message) => show('error', message),
      warning: (message) => show('warning', message),
      info: (message) => show('info', message),
    }),
    [show],
  );

  return (
    <PbToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <PbToast key={toast.id} {...toast} onDismiss={dismiss} />
        ))}
      </div>
    </PbToastContext.Provider>
  );
}

/** Fire a Pebble toast. Must be used within `PbToastProvider`. */
export function usePbToast(): PbToastApi {
  const context = useContext(PbToastContext);
  if (!context) throw new Error('usePbToast must be used within a PbToastProvider');
  return context;
}
