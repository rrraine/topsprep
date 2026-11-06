import type { MasteryBand } from '@topsprep/types';
import { MASTERY_BAND_THRESHOLDS, toMasteryBand } from '@topsprep/types';
import { useEffect, useState } from 'react';

/** `'weak' | 'building' | 'strong'` plus the Knowledge Map's own "never practiced" state —
 *  `toMasteryBand` only covers the first three, since the Admin dashboard it was built for only
 *  ever shows a band once a topic has student data. */
export type KnowledgeMapMasteryBand = MasteryBand | 'not-started';

/**
 * Mastery scale fill color (docs/UI Design Standards.md §2.3's mastery-scale convention, the same
 * one `MASTERY_BAND_THRESHOLDS`/`toMasteryBand` already encode for the Admin dashboard): below
 * `weakThreshold` → red-300, threshold–74% → green-300, 75%+ → green-500, not practiced
 * (`pct === null`) → border-strong. One definition, reused by `PbMasteryRing`/`PbMasteryBar` and
 * the Knowledge Map, so a ring and the bar next to it can never disagree on color.
 */
export function masteryFillVar(
  pct: number | null,
  weakThreshold: number = MASTERY_BAND_THRESHOLDS.weakBelow * 100,
): string {
  if (pct === null) return 'var(--pb-border-strong)';
  if (pct < weakThreshold) return 'var(--pb-red-300)';
  if (pct < MASTERY_BAND_THRESHOLDS.strongFrom * 100) return 'var(--pb-green-300)';
  return 'var(--pb-green-500)';
}

/** `pct === null` → `'not-started'`; otherwise the Std §2.3 band for that percent (0–100). */
export function masteryBandFor(pct: number | null): KnowledgeMapMasteryBand {
  return pct === null ? 'not-started' : toMasteryBand(pct / 100);
}

/**
 * The Weak/Building/Strong/Not started label and status-chip pair (Standards §2.3) for a
 * Knowledge Map mastery band — `color` mirrors `masteryFillVar`'s ring/bar fill exactly, so the
 * dot in a legend or pill always matches the ring it's labeling.
 */
export const MASTERY_BAND_STYLE: Record<
  KnowledgeMapMasteryBand,
  { label: string; color: string; softBg: string; text: string }
> = {
  'not-started': {
    label: 'Not started',
    color: 'var(--pb-border-strong)',
    softBg: 'var(--pb-surface-3)',
    text: 'var(--pb-muted)',
  },
  weak: {
    label: 'Weak',
    color: 'var(--pb-red-300)',
    softBg: 'var(--pb-red-50)',
    text: 'var(--pb-red-700)',
  },
  building: {
    label: 'Building',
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
};

/** Binary red/green tone for a subject's domain-name chip under its Knowledge Map node — unlike
 *  `MASTERY_BAND_STYLE`'s four bands, the chip only ever reads red or green, collapsing
 *  Building/Strong into one "on track" green. `not-started` has no mastery color to collapse, so
 *  it stays a neutral grey rather than falsely claiming either tone. */
export type DomainChipTone = 'red' | 'green' | 'neutral';

export const DOMAIN_CHIP_TONE_STYLE: Record<DomainChipTone, { bg: string; text: string }> = {
  red: { bg: 'var(--pb-red-50)', text: 'var(--pb-red-700)' },
  green: { bg: 'var(--pb-green-100)', text: 'var(--pb-green-700)' },
  neutral: { bg: 'var(--pb-surface-3)', text: 'var(--pb-muted)' },
};

/** `weak` → red, `building`/`strong` → green, `not-started` → neutral. */
export function domainChipToneFor(percent: number | null): DomainChipTone {
  const band = masteryBandFor(percent);
  if (band === 'not-started') return 'neutral';
  return band === 'weak' ? 'red' : 'green';
}

/** Legend order, matching SCREEN_SPECS S13: "Weak · under 55% · Building · 55–74% · Strong · 75%+
 *  · Not started". */
export const MASTERY_BAND_ORDER: KnowledgeMapMasteryBand[] = [
  'weak',
  'building',
  'strong',
  'not-started',
];

/** The legend's "under 55%"/"55–74%"/"75%+" range text, derived from the one shared threshold
 *  pair so it can never drift from the colors it's explaining. */
export const MASTERY_BAND_RANGE_LABEL: Record<MasteryBand, string> = {
  weak: `under ${Math.round(MASTERY_BAND_THRESHOLDS.weakBelow * 100)}%`,
  building: `${Math.round(MASTERY_BAND_THRESHOLDS.weakBelow * 100)}–${
    Math.round(MASTERY_BAND_THRESHOLDS.strongFrom * 100) - 1
  }%`,
  strong: `${Math.round(MASTERY_BAND_THRESHOLDS.strongFrom * 100)}%+`,
};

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
