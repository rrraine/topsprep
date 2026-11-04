'use client';

import { useEffect, useState } from 'react';
import { XIcon } from '../icons/XIcon';

const CLOSE_ANIMATION_MS = 200;

/**
 * @description Right-anchored slide-over for a fixed desktop sidebar collapsed below the desktop
 * breakpoint (Mock Exam's question-nav sidebar and Practice/Zen's session sidebar both use this).
 * Mirrors `Modal`'s mount/close-animation lifecycle rather than reusing `Modal` directly, since
 * this panel is edge-anchored (slides in from the right) instead of centered.
 */
export function SidebarDrawer({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog, e.g. "Question navigator". */
  label: string;
  children: React.ReactNode;
}): React.JSX.Element | null {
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
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mounted, onClose]);

  if (!mounted) return null;

  const backdropAnimation = closing
    ? 'motion-safe:animate-[modal-backdrop-out_200ms_ease-in_forwards]'
    : 'motion-safe:animate-[modal-backdrop-in_200ms_ease-out_forwards]';
  const panelAnimation = closing
    ? 'motion-safe:animate-[drawer-panel-out_200ms_ease-in_forwards]'
    : 'motion-safe:animate-[drawer-panel-in_220ms_ease-out_forwards]';

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden ${backdropAnimation}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`absolute inset-y-0 right-0 flex w-[85vw] max-w-[320px] flex-col bg-pb-surface ${panelAnimation}`}
        style={{ boxShadow: 'var(--pb-shadow-modal)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 rounded-full bg-pb-surface-3 p-1.5 text-pb-muted transition-colors duration-150 hover:bg-pb-border active:scale-90"
        >
          <XIcon className="size-3.5" />
        </button>
        {children}
      </div>
    </div>
  );
}
