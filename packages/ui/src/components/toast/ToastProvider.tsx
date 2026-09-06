'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Toast, type ToastData, type ToastVariant } from './Toast';

/** Per Figma 481-132: success toasts auto-dismiss after ten seconds; error/warning/info toasts
 * are annotated "must be dismissed by the user" and have no auto-dismiss timer. */
const AUTO_DISMISS_MS: Partial<Record<ToastVariant, number>> = {
  success: 10_000,
};

export interface ToastOptions {
  title?: string;
}

export interface ToastApi {
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  warning: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

let nextToastId = 0;

/**
 * @description App-wide provider for the shared Toast component (Figma 481:132). Renders the
 * fixed-position toast stack and exposes `useToast()` so any mutation handler can fire a
 * success/error/warning/info notice without managing its own toast state.
 */
export function ToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (variant: ToastVariant, message: string, options?: ToastOptions) => {
      const id = `toast-${++nextToastId}`;
      setToasts((prev) => [...prev, { id, variant, message, title: options?.title }]);

      const autoDismissMs = AUTO_DISMISS_MS[variant];
      if (autoDismissMs) {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), autoDismissMs),
        );
      }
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
      <div className="pointer-events-none fixed top-4 right-4 z-50 flex flex-col gap-3">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto">
            <Toast {...toast} onDismiss={dismiss} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Fire a toast from the shared Figma 481:132 component. Must be used under `ToastProvider`. */
export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
}
