'use client';

import type {
  PracticalCodeLanguage,
  PracticeConfig,
  PracticeItemAnswer,
  PracticeQuestion,
  PracticeAnswerResult,
  PracticeResponseResult,
  PracticeSelfAssessment,
  PracticeSessionSummary,
  SimulationResumeState,
  StudentPracticeItem,
} from '@topsprep/types';
import { isFeedbackWithheld } from '@topsprep/types';
import { useToast } from '@topsprep/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PRACTICE_INITIAL_BATCH,
  PRACTICE_LOOKAHEAD,
  PRACTICE_MAX_FETCH_BATCH,
  PRACTICE_MAX_HELD_ITEMS,
  PRACTICE_REFILL_BATCH,
} from '../../app/constants/practice.constant';
import {
  CompletePracticeSessionError,
  completePracticeSession,
  completePracticeSessionOnUnload,
  startPracticeSession,
} from '../practice-session-api';
import {
  applyGradedResult,
  fetchNextPracticeItems,
  fetchPracticeSession,
  fetchSimulationResume,
  PracticeSessionLoadError,
  revealPracticeItem,
  submitPracticeAnswer,
  toPracticeQuestion,
} from '../practice-routing-api';
import {
  firstUnansweredIndex,
  isSimulationConfig,
  mergeSavedAnswers,
  orderByPaper,
  shouldCompleteOnPageHide,
  simulationRemainingSeconds,
} from '../simulation-exam';

export type AdaptivePracticeMode = 'ZEN' | 'TARGETED';

/** One routed question and everything the student has done with it this session. */
export interface PracticeSlot {
  item: StudentPracticeItem;
  /** Template-shaped question — answer fields filled in once `result` arrives. */
  question: PracticeQuestion;
  /** Selected option id, free-text answer, or source code. */
  draft: string;
  /** Code items only — the language picked for the draft (python until changed). */
  language?: PracticalCodeLanguage;
  /** Flags and self-ratings stay on this device — no backend for them yet. */
  flagged: boolean;
  selfAssessment: PracticeSelfAssessment | null;
  result: PracticeResponseResult | null;
  /** The server saved this answer but withheld its feedback (a Simulation Exam with feedback at
   *  the end) — there is no `result` to show, and the slot must not be answered again. */
  saved?: boolean;
  pending: boolean;
  /** Set once this slot has been the current question at least once — drives the "viewed"
   *  question-box state for questions opened but not yet answered. */
  viewed: boolean;
}

export interface AdaptivePracticeSession {
  status: 'pending' | 'error' | 'success';
  error: Error | null;
  summary: PracticeSessionSummary | null;
  slots: PracticeSlot[];
  /** Every item in scope has been served — no more will be routed. */
  exhausted: boolean;
  /** The slot to open on: 0, except a resumed Simulation Exam, which opens on its first
   *  unanswered question. */
  initialIndex: number;
  retry: () => void;
  /** Keeps a few routed items ahead of `index` so moving forward never waits on routing. */
  ensureLookahead: (index: number) => void;
  updateSlot: (itemId: string, patch: Partial<Omit<PracticeSlot, 'item'>>) => void;
  /** Grades an answer server-side (or records a peek when `answer` is `null`). */
  grade: (itemId: string, answer: PracticeItemAnswer | null) => Promise<PracticeAnswerResult>;
  /** Ends the session (counts toward the Study Streak) — call once, on exit. Resolves `true` once
   *  it is completed, `false` if the request failed (the session stays open so a retry works). */
  complete: () => Promise<boolean>;
}

/** ZEN has no `PracticeConfig` to key by — TARGETED's stands in for one, so reloading the same
 *  setup resumes the same session instead of starting a fresh one. */
export const storageKey = (mode: AdaptivePracticeMode, config?: PracticeConfig): string =>
  `topsprep_practice_session:${mode}:${config ? JSON.stringify(config) : 'all'}`;

function readStoredSessionId(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStoredSessionId(key: string, value: string | null): void {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Storage unavailable (private mode) — the session just won't resume across a reload.
  }
}

/** Thrown on resume when a Simulation Exam attempt ran out of time while the page was closed; the
 *  attempt has already been submitted, so the host sends the student to its results. */
export class SimulationTimeUpError extends Error {
  constructor(readonly sessionId: string) {
    super('The time limit for this attempt has passed');
    this.name = 'SimulationTimeUpError';
  }
}

interface InitialSession {
  session: PracticeSessionSummary;
  items: StudentPracticeItem[];
  exhausted: boolean;
  /** A resumed Simulation Exam only: the student's saved answers, to merge into the paper. */
  saved?: SimulationResumeState['answers'];
}

/**
 * In-flight session start per storage key + retry attempt. React StrictMode mounts, unmounts, and
 * re-mounts every effect in development — sharing one promise means both runs subscribe to the
 * same start instead of creating two sessions.
 */
const inflightStarts = new Map<string, Promise<InitialSession>>();

async function resumeOrStart(
  key: string,
  mode: AdaptivePracticeMode,
  config?: PracticeConfig,
): Promise<InitialSession> {
  let session: PracticeSessionSummary | null = null;
  let resumed = false;
  const storedId = readStoredSessionId(key);
  if (storedId) {
    session = await fetchPracticeSession(storedId).catch((caught: unknown) => {
      // A Simulation Exam is never silently restarted because of a network blip: only a session
      // that is really gone (404) falls through to a new start.
      if (
        isSimulationConfig(config) &&
        !(caught instanceof PracticeSessionLoadError && caught.status === 404)
      ) {
        throw caught;
      }
      return null;
    });
    if (session?.status !== 'IN_PROGRESS') session = null;
    resumed = session !== null;
    if (
      session &&
      isSimulationConfig(config) &&
      simulationRemainingSeconds(session.startedAt, session.timeLimitMin, Date.now()) === 0
    ) {
      // Out of time while away: submit the attempt now rather than serving more questions.
      // A failed submit surfaces as the error state (with Retry) instead of redirecting to a
      // results page that is still locked.
      try {
        await completePracticeSession(session.id, []);
      } catch (caught) {
        if (!(caught instanceof CompletePracticeSessionError && caught.status === 404))
          throw caught;
      }
      writeStoredSessionId(key, null);
      throw new SimulationTimeUpError(session.id);
    }
  }
  if (!session) {
    const started = await startPracticeSession(mode, config);
    writeStoredSessionId(key, started.id);
    session = await fetchPracticeSession(started.id);
  }
  // Zen starts with a small batch and keeps routing ahead. TARGETED (Library practice) has a
  // fixed count, so the whole set is loaded up front — the question panel can then list every
  // question — fetched in API-sized batches.
  if (!config) {
    const first = await fetchNextPracticeItems(session.id, PRACTICE_INITIAL_BATCH, []);
    return { session, items: first.items, exhausted: first.exhausted };
  }
  // A resumed Simulation Exam first loads the questions already answered (served answer-stripped,
  // with the student's own answers), then routes only the unanswered rest of the paper.
  const resume =
    resumed && isSimulationConfig(config) && session.answeredItemIds.length > 0
      ? await fetchSimulationResume(session.id)
      : null;
  const items: StudentPracticeItem[] = resume ? resume.answers.map((entry) => entry.item) : [];
  const answeredCount = items.length;
  let exhausted = false;
  while (items.length < config.count && !exhausted && items.length < PRACTICE_MAX_HELD_ITEMS) {
    const next = await fetchNextPracticeItems(
      session.id,
      Math.min(PRACTICE_MAX_FETCH_BATCH, config.count - items.length),
      items.slice(answeredCount).map((item) => item.id),
    );
    items.push(...next.items);
    exhausted = next.exhausted || next.items.length === 0;
  }
  if (resume) {
    return {
      session,
      items: orderByPaper(items, resume.paperOrder),
      exhausted: exhausted || items.length >= config.count,
      saved: resume.answers,
    };
  }
  return { session, items, exhausted: exhausted || items.length >= config.count };
}

function toSlot(item: StudentPracticeItem): PracticeSlot {
  return {
    item,
    question: toPracticeQuestion(item),
    draft: '',
    flagged: false,
    selfAssessment: null,
    result: null,
    pending: false,
    viewed: false,
  };
}

/**
 * @description Drives an adaptive Zen/Targeted session against the real backend: resumes this
 * tab's in-progress session for the same mode (or starts one), keeps a short look-ahead of
 * routed items (`progress-sync/` re-routes every refill against freshly updated mastery), and
 * grades every answer server-side. Answer keys never reach the client before an answer or a
 * reveal — `grade(itemId, null)` is reveal-as-miss.
 * @param mode - `ZEN` (whole syllabus) or `TARGETED` (the Library Practice setup's fixed pool,
 * also used for the Study Plan/dashboard/Progress's single-topic practice picks).
 * @param config - Required for `TARGETED` (see `library.interface.ts`'s `PracticeConfig`),
 * ignored otherwise.
 */
export function useAdaptivePracticeSession(
  mode: AdaptivePracticeMode,
  config?: PracticeConfig,
): AdaptivePracticeSession {
  const toast = useToast();
  const [status, setStatus] = useState<'pending' | 'error' | 'success'>('pending');
  const [error, setError] = useState<Error | null>(null);
  const [summary, setSummary] = useState<PracticeSessionSummary | null>(null);
  const [slots, setSlots] = useState<PracticeSlot[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [initialIndex, setInitialIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const sessionIdRef = useRef<string | null>(null);
  const slotsRef = useRef<PracticeSlot[]>([]);
  const refillingRef = useRef(false);
  const exhaustedRef = useRef(false);
  // Mirrors for the stable callbacks below, which read the latest values without re-binding.
  useEffect(() => {
    slotsRef.current = slots;
    exhaustedRef.current = exhausted;
  }, [slots, exhausted]);
  const blocked = mode === 'TARGETED' && !config;
  const key = storageKey(mode, config);

  useEffect(() => {
    if (blocked) return;
    let cancelled = false;

    const inflightKey = `${key}#${attempt}`;
    let start = inflightStarts.get(inflightKey);
    if (!start) {
      start = resumeOrStart(key, mode, config);
      inflightStarts.set(inflightKey, start);
      void start.finally(() => inflightStarts.delete(inflightKey)).catch(() => undefined);
    }

    start
      .then(({ session, items, exhausted: noMore, saved }) => {
        if (cancelled) return;
        sessionIdRef.current = session.id;
        setSummary(session);
        const fresh = items.map(toSlot);
        const restored = saved
          ? mergeSavedAnswers(
              fresh,
              saved.map((entry) => ({
                id: entry.item.id,
                submittedAnswer: entry.submittedAnswer,
                result: entry.result,
              })),
            ).map((slot) => {
              const answered = slot.result !== null || slot.saved === true;
              const question = slot.result
                ? applyGradedResult(slot.question, slot.result)
                : slot.question;
              return answered ? { ...slot, question, viewed: true } : slot;
            })
          : fresh;
        setInitialIndex(saved ? firstUnansweredIndex(restored) : 0);
        setSlots(restored);
        setExhausted(noMore);
        setStatus('success');
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught : new Error('Could not start the session'));
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [mode, config, key, attempt, blocked]);

  // A tab close / hard refresh never runs the exit handlers — finish the session anyway. Not for
  // a Simulation Exam attempt: a reload or tab close must never submit it (it resumes instead),
  // so it gets a leave-page confirmation in place of the auto-submit.
  useEffect(() => {
    if (!shouldCompleteOnPageHide(config)) {
      const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
        if (!sessionIdRef.current) return;
        event.preventDefault();
        // Safari and older Chromium only prompt when returnValue is set.
        event.returnValue = '';
      };
      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }
    const handlePageHide = (): void => {
      if (!sessionIdRef.current) return;
      const viewedItemIds = slotsRef.current
        .filter((slot) => slot.viewed)
        .map((slot) => slot.item.id);
      completePracticeSessionOnUnload(sessionIdRef.current, viewedItemIds);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [config]);

  const ensureLookahead = useCallback((index: number): void => {
    const sessionId = sessionIdRef.current;
    const current = slotsRef.current;
    if (!sessionId || refillingRef.current || exhaustedRef.current) return;
    if (current.length - 1 - index >= PRACTICE_LOOKAHEAD) return;

    refillingRef.current = true;
    const served = current.filter((slot) => !slot.result).map((slot) => slot.item.id);
    fetchNextPracticeItems(sessionId, PRACTICE_REFILL_BATCH, served)
      .then((next) => {
        setSlots((previous) => {
          const known = new Set(previous.map((slot) => slot.item.id));
          return [...previous, ...next.items.filter((item) => !known.has(item.id)).map(toSlot)];
        });
        setExhausted(next.exhausted);
      })
      .catch(() => {
        // The next navigation retries — no need to interrupt the student.
      })
      .finally(() => {
        refillingRef.current = false;
      });
  }, []);

  const updateSlot = useCallback(
    (itemId: string, patch: Partial<Omit<PracticeSlot, 'item'>>): void => {
      setSlots((previous) =>
        previous.map((slot) => (slot.item.id === itemId ? { ...slot, ...patch } : slot)),
      );
    },
    [],
  );

  const grade = useCallback(
    async (itemId: string, answer: PracticeItemAnswer | null): Promise<PracticeAnswerResult> => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) throw new Error('No active session');
      updateSlot(itemId, { pending: true });
      try {
        const result = answer
          ? await submitPracticeAnswer(sessionId, itemId, answer)
          : await revealPracticeItem(sessionId, itemId);
        if (isFeedbackWithheld(result)) {
          setSlots((previous) =>
            previous.map((slot) =>
              slot.item.id === itemId ? { ...slot, pending: false, saved: true } : slot,
            ),
          );
          return result;
        }
        setSlots((previous) =>
          previous.map((slot) =>
            slot.item.id === itemId
              ? {
                  ...slot,
                  pending: false,
                  result,
                  question: applyGradedResult(slot.question, result),
                }
              : slot,
          ),
        );
        return result;
      } catch (caught) {
        updateSlot(itemId, { pending: false });
        toast.error(caught instanceof Error ? caught.message : "Couldn't check your answer.");
        throw caught;
      }
    },
    [toast, updateSlot],
  );

  const complete = useCallback(async (): Promise<boolean> => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return true;
    sessionIdRef.current = null;
    writeStoredSessionId(key, null);
    const viewedItemIds = slotsRef.current
      .filter((slot) => slot.viewed)
      .map((slot) => slot.item.id);
    try {
      await completePracticeSession(sessionId, viewedItemIds);
      return true;
    } catch (caught) {
      // Already submitted (or gone): nothing left to complete.
      if (caught instanceof CompletePracticeSessionError && caught.status === 404) return true;
      // Keep the session open locally so the caller can retry.
      sessionIdRef.current = sessionId;
      writeStoredSessionId(key, sessionId);
      return false;
    }
  }, [key]);

  if (blocked) {
    return {
      status: 'error',
      error: new Error('No practice setup found — start one from the Review page or the Library.'),
      summary: null,
      slots: [],
      exhausted: true,
      initialIndex: 0,
      retry: () => undefined,
      ensureLookahead,
      updateSlot,
      grade,
      complete,
    };
  }

  return {
    status,
    error,
    summary,
    slots,
    exhausted,
    initialIndex,
    retry: () => {
      setStatus('pending');
      setError(null);
      setAttempt((value) => value + 1);
    },
    ensureLookahead,
    updateSlot,
    grade,
    complete,
  };
}
