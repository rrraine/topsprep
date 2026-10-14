import type { MasteryStatus } from '@topsprep/types';
import { useEffect, useState } from 'react';

/**
 * One color language for mastery everywhere progress is shown — the same four statuses and dots
 * the Study Plan's topic list uses, so a "Priority" section on the map is the same red as a
 * "Priority" topic in the plan.
 */
export const MASTERY_STATUS_STYLE: Record<
  MasteryStatus,
  { label: string; color: string; softBg: string; text: string }
> = {
  'not-started': { label: 'Not started', color: '#d1d5dc', softBg: '#f3f4f6', text: '#6a7282' },
  developing: { label: 'Developing', color: '#e3a53f', softBg: '#fdf3e1', text: '#b45309' },
  strong: { label: 'Strong', color: '#3fae5e', softBg: '#e3f5e6', text: '#1f7a3d' },
  priority: { label: 'Priority', color: '#e7645a', softBg: '#fde8e6', text: '#c0392b' },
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
