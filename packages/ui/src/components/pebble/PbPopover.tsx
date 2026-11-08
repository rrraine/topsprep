'use client';

import { useEffect, useRef } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';

export interface PbPopoverProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Horizontal alignment of the anchored (desktop) panel relative to its trigger. The caller's
   * trigger wrapper needs `position: relative` for this to anchor correctly. */
  align?: 'left' | 'right';
  /** Panel width above the 640px breakpoint. Below it the panel always fills the screen width as
   * a bottom sheet (Standards §6.6). */
  widthClassName?: string;
  className?: string;
  'aria-label'?: string;
  /** The button that toggles this popover. Clicks on it aren't treated as "outside", so the
   * trigger's own toggle can close the popover instead of it closing and instantly reopening. */
  triggerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * @description Generic anchored popover (Standards §6.6): `shadow-pop`, 20px radius, `border`,
 * anchored under its trigger on desktop. Below the 640px breakpoint it becomes a full-width
 * bottom sheet over a scrim instead, per Standards §4.5/§6.6. Closes on Escape or an outside
 * click/tap (the scrim, on the bottom-sheet layout). Doesn't manage its own open state or
 * position the trigger — the caller wraps `{ trigger, <PbPopover open onClose>panel</PbPopover> }`
 * in a `relative` container, the same pattern `NotificationBell`/`PbProfileMenu` already use.
 * @param props - Open state, close handler, panel content, alignment and width.
 */
export function PbPopover({
  open,
  onClose,
  children,
  align = 'right',
  widthClassName = 'w-[min(360px,calc(100vw-2rem))]',
  className = '',
  triggerRef,
  ...rest
}: PbPopoverProps): React.JSX.Element | null {
  const panelRef = useRef<HTMLDivElement>(null);
  useClickOutside(panelRef, onClose, open, triggerRef);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* Scrim — invisible and non-interactive above 640px (the anchored panel closes via
       * useClickOutside instead), the bottom sheet's dismiss target below it. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 hidden max-sm:block"
        style={{ background: 'rgba(var(--pb-shade), 0.32)' }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={rest['aria-label']}
        className={`absolute top-[calc(100%+8px)] z-[51] rounded-[20px] border border-pb-border bg-pb-surface motion-safe:animate-[progress-fade-up_180ms_ease-out_both] max-sm:fixed max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:rounded-b-none max-sm:rounded-t-[20px] ${align === 'right' ? 'right-0' : 'left-0'} ${widthClassName} ${className}`}
        style={{ boxShadow: 'var(--pb-shadow-pop)' }}
      >
        {children}
      </div>
    </>
  );
}
