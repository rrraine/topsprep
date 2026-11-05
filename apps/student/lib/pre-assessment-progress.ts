import type { PreAssessmentResponseInput } from '@topsprep/types';

/** What a student has done so far in the pre-assessment, kept across a refresh. */
export interface PreAssessmentProgress {
  /** Question id → option id or "idk". */
  choices: Record<string, string>;
  /** Question id → milliseconds spent. */
  timesMs: Record<string, number>;
}

/** The slice of `Storage` this module needs — lets tests pass an in-memory stand-in. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const EMPTY: PreAssessmentProgress = { choices: {}, timesMs: {} };

/** Tab-storage key — per student and per question-set version, so an older version never merges. */
export function progressStorageKey(email: string, version: number): string {
  return `topsprep_pre_assessment:${email.toLowerCase()}:v${version}`;
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((entry) => typeof entry === 'string')
  );
}

function isNumberRecord(value: unknown): value is Record<string, number> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  );
}

/** @description Saved progress for `key`, or empty when missing, unreadable or malformed. */
export function readProgress(storage: KeyValueStorage | null, key: string): PreAssessmentProgress {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as { choices?: unknown; timesMs?: unknown };
    return {
      choices: isStringRecord(parsed.choices) ? parsed.choices : {},
      timesMs: isNumberRecord(parsed.timesMs) ? parsed.timesMs : {},
    };
  } catch {
    return { ...EMPTY };
  }
}

/** @description Saves progress; silently does nothing when storage is unavailable. */
export function writeProgress(
  storage: KeyValueStorage | null,
  key: string,
  progress: PreAssessmentProgress,
): void {
  try {
    storage?.setItem(key, JSON.stringify(progress));
  } catch {
    // Storage full or blocked — progress just won't survive a refresh.
  }
}

/** @description Removes saved progress (after submit, or when the question set changed). */
export function clearProgress(storage: KeyValueStorage | null, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}

/** @description Adds `ms` to a question's running time; ignores zero or negative amounts. */
export function addTime(
  timesMs: Record<string, number>,
  questionId: string,
  ms: number,
): Record<string, number> {
  if (ms <= 0) return timesMs;
  return { ...timesMs, [questionId]: (timesMs[questionId] ?? 0) + ms };
}

/** @description The submit body's responses — answered questions only, times rounded to whole ms. */
export function toSubmitResponses(progress: PreAssessmentProgress): PreAssessmentResponseInput[] {
  return Object.entries(progress.choices).map(([questionId, choice]) => ({
    questionId,
    choice,
    timeMs: Math.round(progress.timesMs[questionId] ?? 0),
  }));
}
