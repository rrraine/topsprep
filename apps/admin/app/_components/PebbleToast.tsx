'use client';

import { CheckIcon, type ToastProps, XIcon } from '@topsprep/ui';
import { useEffect, useRef, useState } from 'react';

/** Icon badge, icon glyph, countdown bar, and fallback title per variant. */
const VARIANT_STYLES: Record<
  ToastProps['variant'],
  { badge: string; glyph: string; bar: string; defaultTitle: string }
> = {
  success: {
    badge: 'bg-pb-green-500 text-pb-ink',
    glyph: '✓',
    bar: 'bg-pb-green-500',
    defaultTitle: 'Done',
  },
  error: {
    badge: 'bg-pb-red-600 text-pb-surface',
    glyph: '!',
    bar: 'bg-pb-red-600',
    defaultTitle: 'Something went wrong',
  },
  warning: {
    badge: 'bg-pb-red-300 text-pb-surface',
    glyph: '!',
    bar: 'bg-pb-red-300',
    defaultTitle: 'Heads up',
  },
  info: {
    badge: 'bg-pb-surface-3 text-pb-ink',
    glyph: 'i',
    bar: 'bg-pb-border-strong',
    defaultTitle: 'Note',
  },
};

/**
 * @description Pebble toast card (Standards §6.7): an ink pill-like card with a small round status
 * badge, title + message, optional action, and a close button. Plugs into the shared
 * `ToastProvider` through its `toastComponent` prop, so it keeps the provider's timer behavior:
 * hovering or focusing pauses the countdown bar, and dismissal fades out.
 * @param props - The provider's toast data plus its timer and dismiss callbacks.
 */
export function PebbleToast({
  id,
  variant,
  title,
  message,
  action,
  durationMs,
  exiting,
  paused,
  onDismiss,
  onPause,
  onResume,
}: ToastProps): React.JSX.Element {
  const style = VARIANT_STYLES[variant];
  const isAssertive = variant === 'error' || variant === 'warning';
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isHeld = isHovered || isFocused;
  const wasHeld = useRef(false);

  useEffect(() => {
    if (isHeld === wasHeld.current) return;
    wasHeld.current = isHeld;
    if (isHeld) onPause(id);
    else onResume(id);
  }, [isHeld, id, onPause, onResume]);

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      className={`relative flex w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[20px] bg-pb-ink text-pb-surface shadow-pb-pop motion-safe:animate-[progress-fade-up_200ms_ease-out_both] ${
        exiting ? 'toast-fade-out' : ''
      }`}
    >
      <div className="flex items-start gap-3 py-3.5 pr-3 pl-4">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${style.badge}`}
        >
          {variant === 'success' ? <CheckIcon className="size-3" /> : style.glyph}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-[13px] font-semibold">{title ?? style.defaultTitle}</p>
          <p className="text-xs leading-relaxed opacity-80">{message}</p>
          {action ? (
            <button
              type="button"
              onClick={action.onClick}
              className="mt-1 w-fit text-xs font-semibold underline underline-offset-2 hover:opacity-80"
            >
              {action.label}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          title="Dismiss notification"
          onClick={() => onDismiss(id)}
          className="pb-hit flex size-7 shrink-0 items-center justify-center rounded-full opacity-80 transition-[background-color] duration-200 hover:bg-pb-surface/15 hover:opacity-100"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
      <div
        className={`h-1 w-full ${style.bar} ${exiting ? '' : 'toast-progress-bar'}`}
        style={
          {
            '--toast-duration': `${durationMs}ms`,
            '--toast-play-state': paused ? 'paused' : 'running',
          } as React.CSSProperties
        }
      />
    </div>
  );
}
