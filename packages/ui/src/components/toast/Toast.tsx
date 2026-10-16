'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { WarningIcon } from '../icons/WarningIcon';
import { XCircleIcon } from '../icons/XCircleIcon';
import { XIcon } from '../icons/XIcon';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastData {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
  /** Optional inline action button, e.g. "Retry" on a failed-save error toast. Clicking it does
   *  not dismiss the toast on its own — the caller's `onClick` decides whether to. */
  action?: ToastAction;
  /** True while the exit animation is playing, just before the toast is removed. */
  exiting?: boolean;
  /** True while the auto-dismiss countdown is suspended (toast is hovered or focused). */
  paused?: boolean;
}

export interface ToastProps extends ToastData {
  /** Total ms before this toast auto-dismisses — the single source of truth `ToastProvider`
   * sizes its timer from, passed down so the bottom bar's animation always matches it exactly
   * instead of duplicating the duration as a separately hardcoded value. */
  durationMs: number;
  onDismiss: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
}

/** Per Figma 481-132: bg tint, accent-bar/icon color, icon, and default title per variant. */
const VARIANT_STYLES: Record<
  ToastVariant,
  {
    background: string;
    accentText: string;
    accentBg: string;
    icon: React.ComponentType<{ className?: string }>;
    defaultTitle: string;
  }
> = {
  success: {
    background: 'bg-[#e9f3e8]',
    accentText: 'text-[#387a23]',
    accentBg: 'bg-[#387a23]',
    icon: CheckCircleIcon,
    defaultTitle: 'Success',
  },
  error: {
    background: 'bg-[#f8e9e9]',
    accentText: 'text-[#ff0404]',
    accentBg: 'bg-[#ff0404]',
    icon: XCircleIcon,
    defaultTitle: 'Error',
  },
  warning: {
    background: 'bg-[#fcf9e9]',
    accentText: 'text-[#f5b731]',
    accentBg: 'bg-[#f5b731]',
    icon: WarningIcon,
    defaultTitle: 'Warning',
  },
  info: {
    background: 'bg-[#ecf0fc]',
    accentText: 'text-[#3664dd]',
    accentBg: 'bg-[#3664dd]',
    icon: InfoIcon,
    defaultTitle: 'Info',
  },
};

/**
 * @description A single toast card per the shared Toast component in Figma (node 481:132):
 * tinted background, variant icon + colored accent bar, title/message, and a manual close button.
 * Every toast auto-dismisses after `durationMs`, with the bottom bar animating from empty to full
 * width over that exact same window (via the `--toast-duration` custom property, so it can never
 * drift out of sync with the real timer in `ToastProvider`) — `exiting` (set for both the
 * auto-dismiss timer and a manual close) plays a fade-out instead of disappearing instantly.
 *
 * Hovering or focusing the card pauses both the countdown and the bar (`--toast-play-state`
 * flips to `paused`, driven by the `paused` prop from `ToastProvider`); it resumes when neither
 * condition holds any more. Hover and focus are tracked separately and combined locally (`isHeld`)
 * so, e.g., a mouse leaving while the close button still has keyboard focus doesn't resume the
 * countdown out from under the user.
 */
export function Toast({
  variant,
  title,
  message,
  action,
  onDismiss,
  onPause,
  onResume,
  id,
  durationMs,
  exiting,
  paused,
}: ToastProps): React.JSX.Element {
  const { background, accentText, accentBg, icon: Icon, defaultTitle } = VARIANT_STYLES[variant];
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
      className={`relative flex w-full max-w-sm flex-col overflow-hidden rounded-xl shadow-[0px_4px_4px_0px_rgba(0,0,0,0.25)] sm:max-w-md ${background} ${exiting ? 'toast-fade-out' : ''}`}
    >
      <div className="flex items-start gap-3 p-4">
        <Icon className={`size-6 shrink-0 ${accentText}`} />
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-sm font-semibold text-[#101828]">{title ?? defaultTitle}</p>
          <p className="pt-0.5 text-xs text-[#4a5565]">{message}</p>
          {action ? (
            <button
              type="button"
              onClick={action.onClick}
              className={`mt-1.5 text-xs font-semibold underline underline-offset-2 transition-opacity duration-150 hover:opacity-70 ${accentText}`}
            >
              {action.label}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => onDismiss(id)}
          className="shrink-0 rounded p-0.5 text-[#4a5565] hover:bg-black/5"
        >
          <XIcon className="size-4" />
        </button>
      </div>
      <div
        className={`h-1 w-full ${accentBg} ${exiting ? '' : 'toast-progress-bar'}`}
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
