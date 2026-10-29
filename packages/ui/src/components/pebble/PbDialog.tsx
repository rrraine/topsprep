'use client';

import { useEffect, useId, useRef, useState } from 'react';

export interface PbDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  closeOnBackdropClick?: boolean;
}

const CLOSE_ANIMATION_MS = 180;

/**
 * @description Pebble confirmation/dialog shell (Standards §6.5): `rgba(53,53,53,.32)` scrim,
 * a centered 400px-max panel with 24px radius, `role="dialog"`/`aria-modal`/`aria-labelledby`/
 * `aria-describedby`, Escape/backdrop-click to close, and focus moved into the panel on open.
 * Reuses the same mount/closing-animation state machine as the legacy `Modal` — only the token
 * classes and ARIA wiring differ, since Pebble's scrim/radius/padding are different from the
 * pre-rebrand modal.
 * @param props - Open state, close handler, title/description (wired to ARIA), body, and footer
 * (action buttons — put the safe action first/primary-green and the destructive one as danger).
 */
export function PbDialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  closeOnBackdropClick = true,
}: PbDialogProps): React.JSX.Element | null {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const timeout = setTimeout(() => setMounted(false), CLOSE_ANIMATION_MS);
    return () => clearTimeout(timeout);
  }, [open, mounted]);

  useEffect(() => {
    if (!mounted) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mounted, onClose]);

  if (!mounted) return null;

  const backdropAnimation = closing
    ? 'motion-safe:animate-[modal-backdrop-out_180ms_ease-in_forwards]'
    : 'motion-safe:animate-[modal-backdrop-in_180ms_ease-out_forwards]';
  const panelAnimation = closing
    ? 'motion-safe:animate-[modal-panel-out_180ms_ease-in_forwards]'
    : 'motion-safe:animate-[modal-panel-in_220ms_ease-out_forwards]';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-6 ${backdropAnimation}`}
      style={{ background: 'rgba(var(--pb-shade), 0.32)' }}
      onClick={
        closeOnBackdropClick
          ? (event) => {
              if (event.target === event.currentTarget) onClose();
            }
          : undefined
      }
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`z-[51] w-full max-w-[400px] rounded-[24px] border border-pb-border bg-pb-surface p-7 outline-none ${panelAnimation}`}
      >
        <h2 id={titleId} className="text-[18px] font-bold tracking-tight text-pb-ink">
          {title}
        </h2>
        {description ? (
          <p id={descriptionId} className="mt-1.5 text-[13px] text-pb-muted">
            {description}
          </p>
        ) : null}
        {children ? <div className="mt-4">{children}</div> : null}
        {footer ? <div className="mt-6 flex justify-end gap-2.5">{footer}</div> : null}
      </div>
    </div>
  );
}
