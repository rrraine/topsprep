import type { MasteryStatus } from '@topsprep/types';
import { useEffect, useState } from 'react';

/**
 * One color language for mastery everywhere progress is shown — the same four statuses and dots
 * the Study Plan's topic list uses, so a "Priority" section on the map is the same red as a
 * "Priority" topic in the plan. `color` is the ring/bar *fill* (Standards' mastery-scale
 * convention: weak → red-300, building → green-300, strong → green-500, not practiced →
 * border-strong); `softBg`/`text` are the status-chip pair (Standards §2.3). Plain `--pb-*`
 * strings, not Tailwind classes, since every consumer here uses them as SVG fill/stroke
 * attributes or inline styles — but they still flip with dark mode, since the CSS variables do.
 */
export const MASTERY_STATUS_STYLE: Record<
  MasteryStatus,
  { label: string; color: string; softBg: string; text: string }
> = {
  'not-started': {
    label: 'Not started',
    color: 'var(--pb-border-strong)',
    softBg: 'var(--pb-surface-3)',
    text: 'var(--pb-muted)',
  },
  developing: {
    label: 'Developing',
    color: 'var(--pb-green-300)',
    softBg: 'var(--pb-green-50)',
    text: 'var(--pb-green-700)',
  },
  strong: {
    label: 'Strong',
    color: 'var(--pb-green-500)',
    softBg: 'var(--pb-green-100)',
    text: 'var(--pb-green-700)',
  },
  priority: {
    label: 'Priority',
    color: 'var(--pb-red-300)',
    softBg: 'var(--pb-red-50)',
    text: 'var(--pb-red-700)',
  },
};

/** Legend order — most urgent first. */
export const MASTERY_STATUS_ORDER: MasteryStatus[] = [
  'priority',
  'developing',
  'strong',
  'not-started',
];

/**
 * @description `false` on the first render, `true` from the next animation frame — lets bars and
 * rings start at 0 and *transition* to their value instead of appearing already filled. Set in a
 * `requestAnimationFrame` callback (not synchronously in the effect) so the browser paints the
 * empty state first.
 */
export function useAfterFirstPaint(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return ready;
}
