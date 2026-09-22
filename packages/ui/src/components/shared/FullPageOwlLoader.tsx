'use client';

import { useEffect, useState } from 'react';
import { OwlLoaderV2 } from './OwlLoaderV2';
import { ProgressBar } from './ProgressBar';

export interface FullPageOwlLoaderProps {
  /** Set once the load actually finishes to play the `success` beat before the caller unmounts
   *  this (via `onDone`). Omit entirely for loads that just navigate away on completion (e.g. an
   *  OAuth callback) — the mascot plays `waking` once, then holds in `processing` until unmount. */
  readonly complete?: boolean;
  /** Fires once the `success` beat finishes playing, after `complete` becomes `true`. */
  readonly onDone?: () => void;
  /** 0–100 for a determinate bar; omit for the indeterminate default (most action-based loads
   *  don't have a real completion percentage to drive one). */
  readonly progress?: number;
  readonly className?: string;
}

/** Matches the mockup's authored Wake scene duration. */
const WAKE_MS = 1500;
/** Matches the mockup's authored Ready scene duration. */
const SUCCESS_MS = 1800;

type Phase = 'waking' | 'processing' | 'success';

/**
 * @description Full-page/initial-load context for `OwlLoaderV2` — plays Wake → Processing → (on
 * `complete`) Ready, matching the design mockup's own scene sequence, with no label text or
 * percentage readout (the mockup's own scene descriptions never mention a numeric % either — only
 * "the gold bar fills"). The gold fill-bar is replaced by the app's standard `ProgressBar`.
 * @param props - Whether the load has finished, a completion callback, and optional determinate
 * progress.
 */
export function FullPageOwlLoader({
  complete = false,
  onDone,
  progress,
  className = '',
}: FullPageOwlLoaderProps): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>('waking');

  // Wake plays once, unconditionally, regardless of how quickly `complete` arrives — the scene
  // sequence always runs in order.
  useEffect(() => {
    if (phase !== 'waking') return;
    const timer = setTimeout(() => setPhase('processing'), WAKE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // Re-checked whenever `phase` changes so a `complete` that arrived mid-Wake is honored the
  // moment Wake hands off to Processing, instead of being missed.
  useEffect(() => {
    if (!complete || phase === 'waking' || phase === 'success') return;
    setPhase('success');
  }, [complete, phase]);

  useEffect(() => {
    if (phase !== 'success') return;
    const timer = setTimeout(() => onDone?.(), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [phase, onDone]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-navy ${className}`}
    >
      <OwlLoaderV2 state={phase} size={200} />
      <div className="w-56">
        <ProgressBar
          variant={progress === undefined ? 'indeterminate' : 'determinate'}
          value={progress}
          trackColor="rgba(255, 255, 255, 0.15)"
          aria-label="Loading"
        />
      </div>
    </div>
  );
}
