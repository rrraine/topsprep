'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Toast, type ToastAction, type ToastBrand, type ToastData, type ToastProps } from './Toast';

/**
 * Every toast — regardless of variant — auto-dismisses after this long, unless the user dismisses
 * it manually first or pauses it by hovering/focusing it. Single source of truth: `Toast.tsx`
 * reads this same value (passed as `durationMs`) to size the bottom bar's fill animation, so the
 * bar always finishes exactly when the toast actually disappears — change it here and both update.
 */
const AUTO_DISMISS_MS = 10_000;

/** Keep in sync with the `toast-fade-out` keyframe duration applied in Toast.tsx. */
const FADE_OUT_MS = 200;

export interface ToastOptions {
  title?: string;
  /** Optional inline action, e.g. `{ label: 'Retry', onClick: () => mutation.mutate(vars) }`. */
  action?: ToastAction;
}

export interface ToastApi {
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  warning: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

let nextToastId = 0;

interface TimerState {
  /** ms remaining before auto-dismiss; only trustworthy while paused (startedAt === null). */
  remainingMs: number;
  /** Timestamp the current countdown segment started, or null while paused. */
  startedAt: number | null;
  handle: ReturnType<typeof setTimeout> | null;
}

/**
 * @description App-wide provider for the shared Toast component (Figma 481:132). Renders the
 * fixed-position toast stack (bottom-right, clear of the top-right notification bell) and exposes
 * `useToast()` so any mutation handler can fire a success/error/warning/info notice without
 * managing its own toast state.
 *
 * Each toast's auto-dismiss timer is tracked in `timerStates` (a ref, not React state, since only
 * the derived `paused` flag needs to trigger a render) as remaining-time-plus-start-timestamp
 * rather than a single fire-and-forget timeout, so `pause`/`resume` can suspend and continue the
 * countdown from wherever it left off instead of restarting it. `dismiss` (called by the timer
 * firing naturally, or by a manual close) marks the toast `exiting` so `Toast.tsx` can play its
 * fade-out instead of vanishing instantly, then actually removes it after `FADE_OUT_MS` — the same
 * path for both dismissal routes, so they animate identically.
 */
export interface ToastProviderProps {
  children: React.ReactNode;
  /** Renders each toast card. Defaults to the shared `Toast`; an app can pass its own themed card
   *  that takes the same props (timer, pause/resume, dismiss) without changing the provider. */
  toastComponent?: React.ComponentType<ToastProps>;
  /** `'pebble'` in the student app; Admin keeps the default. */
  brand?: ToastBrand;
}

export function ToastProvider({
  children,
  toastComponent: ToastCard = Toast,
  brand = 'topsprep',
}: ToastProviderProps): React.JSX.Element {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const timerStates = useRef(new Map<string, TimerState>());
  // Ids already fading out — guards a manual close racing the auto-dismiss timer (or a
  // double-close) from restarting the fade-out animation or its removal timeout.
  const exitingIds = useRef(new Set<string>());

  const dismiss = useCallback((id: string) => {
    if (exitingIds.current.has(id)) return;
    exitingIds.current.add(id);

    const state = timerStates.current.get(id);
    if (state?.handle) clearTimeout(state.handle);
    timerStates.current.delete(id);

    setToasts((prev) =>
      prev.map((toast) => (toast.id === id ? { ...toast, exiting: true } : toast)),
    );

    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
      exitingIds.current.delete(id);
    }, FADE_OUT_MS);
  }, []);

  const pause = useCallback((id: string) => {
    const state = timerStates.current.get(id);
    if (!state || state.startedAt === null) return; // no timer, or already paused
    if (state.handle) clearTimeout(state.handle);
    state.remainingMs = Math.max(0, state.remainingMs - (Date.now() - state.startedAt));
    state.startedAt = null;
    state.handle = null;
    setToasts((prev) =>
      prev.map((toast) => (toast.id === id ? { ...toast, paused: true } : toast)),
    );
  }, []);

  const resume = useCallback(
    (id: string) => {
      const state = timerStates.current.get(id);
      if (!state || state.startedAt !== null || exitingIds.current.has(id)) return;
      state.startedAt = Date.now();
      state.handle = setTimeout(() => dismiss(id), state.remainingMs);
      setToasts((prev) =>
        prev.map((toast) => (toast.id === id ? { ...toast, paused: false } : toast)),
      );
    },
    [dismiss],
  );

  const show = useCallback(
    (variant: ToastData['variant'], message: string, options?: ToastOptions) => {
      const id = `toast-${++nextToastId}`;
      setToasts((prev) => [
        ...prev,
        {
          id,
          variant,
          message,
          title: options?.title,
          action: options?.action,
          paused: false,
          exiting: false,
        },
      ]);
      timerStates.current.set(id, {
        remainingMs: AUTO_DISMISS_MS,
        startedAt: Date.now(),
        handle: setTimeout(() => dismiss(id), AUTO_DISMISS_MS),
      });
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message, options) => show('success', message, options),
      error: (message, options) => show('error', message, options),
      warning: (message, options) => show('warning', message, options),
      info: (message, options) => show('info', message, options),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-3">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <ToastCard
              {...toast}
              durationMs={AUTO_DISMISS_MS}
              brand={brand}
              onDismiss={dismiss}
              onPause={pause}
              onResume={resume}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Fire a toast from the shared Figma 481:132 component. Must be used within `ToastProvider`. */
export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
}
