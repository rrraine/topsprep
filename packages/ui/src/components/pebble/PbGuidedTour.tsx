'use client';

import { useEffect, useLayoutEffect, useState } from 'react';

export interface PbGuidedTourStep {
  /** `id` of the DOM element this step spotlights — must be present on the page while the tour
   *  is open (e.g. a wrapper `<div id="d-score">` around the target card). */
  targetId: string;
  title: string;
  body: string;
}

export interface PbGuidedTourProps {
  steps: PbGuidedTourStep[];
  open: boolean;
  onClose: () => void;
}

const CARD_WIDTH = 320;
const CARD_MARGIN = 16;
const SPOTLIGHT_PADDING = 8;

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function measure(targetId: string): Rect | null {
  const el = document.getElementById(targetId);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

/**
 * @description Guided tour overlay (Standards: `screenshots/27-guided-tour.jpg`): a spotlight
 * cutout over the current step's target element (via an oversized `box-shadow` instead of an SVG
 * mask) plus a positioned card — step chip, title, body, progress dots, Back/Next/Done and a
 * close (×) button. Arrow keys and Esc work, and the card/spotlight reposition on resize/scroll.
 * Opening resets to step 0; the caller owns `open` (e.g. the shell's "?" button) and is
 * responsible for not rendering this until `steps` has entries for the current screen.
 * @param props - The step list (target id + copy), open state, and a close handler.
 */
export function PbGuidedTour({
  steps,
  open,
  onClose,
}: PbGuidedTourProps): React.JSX.Element | null {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  const step = steps[stepIndex];

  useLayoutEffect(() => {
    if (!open || !step) return;
    const update = (): void => setRect(measure(step.targetId));
    update();
    const el = document.getElementById(step.targetId);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // Scrolling into view can take a moment to settle — re-measure a beat later too.
    const settle = setTimeout(update, 320);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      clearTimeout(settle);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;

    // Handled keys stop here, so a tour opened over a `Modal` (which also closes on Escape)
    // doesn't close the modal underneath it too.
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        goNext();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    }

    function goNext(): void {
      setStepIndex((prev) => {
        if (prev >= steps.length - 1) {
          onClose();
          return prev;
        }
        return prev + 1;
      });
    }

    // Capture phase on `window` runs before any `document` listener, e.g. `Modal`'s.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, onClose, steps.length]);

  if (!open || !step) return null;

  const isLast = stepIndex === steps.length - 1;

  const cardTop = rect ? rect.top + rect.height + SPOTLIGHT_PADDING + 12 : null;
  const cardLeft = rect
    ? Math.min(Math.max(rect.left, CARD_MARGIN), window.innerWidth - CARD_WIDTH - CARD_MARGIN)
    : null;
  const cardFitsBelow = cardTop !== null && cardTop + 200 < window.innerHeight;
  const resolvedTop = rect
    ? cardFitsBelow
      ? rect.top + rect.height + SPOTLIGHT_PADDING + 12
      : Math.max(CARD_MARGIN, rect.top - SPOTLIGHT_PADDING - 12 - 200)
    : CARD_MARGIN;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Guided tour">
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl transition-[top,left,width,height] duration-200"
          style={{
            top: rect.top - SPOTLIGHT_PADDING,
            left: rect.left - SPOTLIGHT_PADDING,
            width: rect.width + SPOTLIGHT_PADDING * 2,
            height: rect.height + SPOTLIGHT_PADDING * 2,
            boxShadow: '0 0 0 9999px rgba(var(--pb-shade), 0.55)',
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{ background: 'rgba(var(--pb-shade), 0.55)' }}
        />
      )}

      <div
        className="fixed w-[320px] rounded-[20px] border border-pb-border bg-pb-surface p-5 shadow-[0_18px_55px_-25px_rgba(0,0,0,0.45)]"
        style={{ top: resolvedTop, left: cardLeft ?? CARD_MARGIN }}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-bold text-pb-green-700">
            {stepIndex + 1} of {steps.length}
          </span>
          <button
            type="button"
            aria-label="Close guided tour"
            onClick={onClose}
            className="relative flex size-7 shrink-0 items-center justify-center rounded-full text-pb-muted hover:bg-pb-surface-3 hover:text-pb-ink"
          >
            <span aria-hidden="true" className="text-[16px] leading-none">
              ×
            </span>
          </button>
        </div>

        <h2 className="mt-2.5 text-[16px] font-bold text-pb-ink">{step.title}</h2>
        <p className="mt-1.5 text-[13px] leading-5 text-pb-muted">{step.body}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((s, index) => (
              <span
                key={s.targetId}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  index === stepIndex ? 'w-5 bg-pb-ink' : 'w-1.5 bg-pb-border-strong'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="rounded-full px-3 py-2 text-[13px] font-semibold text-pb-ink hover:bg-pb-surface-3"
              >
                Back
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                isLast ? onClose() : setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
              }
              // `--pb-action` comes from pebble.css, which only the Student app loads — the Admin
              // app falls back to its own primary-button ink.
              className="rounded-full bg-[var(--pb-action,var(--pb-ink))] px-4 py-2 text-[13px] font-bold text-pb-surface hover:bg-[var(--pb-action-hover,var(--pb-ink-hover))]"
            >
              {isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
