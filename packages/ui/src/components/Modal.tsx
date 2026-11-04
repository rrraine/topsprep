'use client';

import { useEffect, useState } from 'react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Classes for the panel — sizing, background, rounding. Layout/animation are handled here. */
  panelClassName?: string;
  closeOnBackdropClick?: boolean;
  /** Classes for the dimmed backdrop's color and blur. Defaults to the original black/40 blur. */
  backdropClassName?: string;
}

const CLOSE_ANIMATION_MS = 180;

/**
 * @description Shared modal shell: blurred/dimmed backdrop, a centered animated panel, Escape-to-
 * close, backdrop-click-to-close, and body-scroll lock while open. Stays mounted for
 * `CLOSE_ANIMATION_MS` after `open` goes false so the closing animation can play instead of the
 * panel disappearing instantly. Content-bank's Add Question and confirmation modals both wrap this
 * rather than reimplementing open/close mechanics.
 * @param props - Open state, close handler, panel content, and optional panel styling.
 */
export function Modal({
  open,
  onClose,
  children,
  panelClassName = '',
  closeOnBackdropClick = true,
  backdropClassName = 'bg-black/40 backdrop-blur-sm',
}: ModalProps): React.JSX.Element | null {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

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
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${backdropClassName} ${backdropAnimation}`}
      onClick={
        closeOnBackdropClick
          ? (event) => {
              if (event.target === event.currentTarget) onClose();
            }
          : undefined
      }
    >
      <div className={`${panelAnimation} ${panelClassName}`}>{children}</div>
    </div>
  );
}
