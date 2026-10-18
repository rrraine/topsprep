'use client';

import type {
  PracticeItemAnswer,
  PracticeQuestion,
  PracticeResponseResult,
  PracticeSelfAssessment,
  PracticeSessionSummary,
  StudentPracticeItem,
} from '@topsprep/types';
import { useToast } from '@topsprep/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PRACTICE_INITIAL_BATCH,
  PRACTICE_LOOKAHEAD,
  PRACTICE_REFILL_BATCH,
} from '../../app/constants/practice.constant';
import {
  completePracticeSession,
  completePracticeSessionOnUnload,
  startPracticeSession,
} from '../practice-session-api';
import {
  applyGradedResult,
  fetchNextPracticeItems,
  fetchPracticeSession,
  revealPracticeItem,
  runSampleTests,
  submitPracticeAnswer,
  toPracticeQuestion,
} from '../practice-routing-api';

export type AdaptivePracticeMode = 'ZEN' | 'STUDY_AREA';

/** One routed question and everything the student has done with it this session. */
export interface PracticeSlot {
  item: StudentPracticeItem;
  /** Template-shaped question — answer fields filled in once `result` arrives. */
  question: PracticeQuestion;
  /** Selected option id, free-text answer, or source code. */
  draft: string;
  diagramXml: string | null;
  /** Private notes, flags, and self-ratings stay on this device — no backend for them yet. */
  notes: string;
  flagged: boolean;
  selfAssessment: PracticeSelfAssessment | null;
  result: PracticeResponseResult | null;
  pending: boolean;
}

export interface AdaptivePracticeSession {
  status: 'pending' | 'error' | 'success';
  error: Error | null;
  summary: PracticeSessionSummary | null;
  slots: PracticeSlot[];
  /** Every item in scope has been served — no more will be routed. */
  exhausted: boolean;
  retry: () => void;
  /** Keeps a few routed items ahead of `index` so moving forward never waits on routing. */
  ensureLookahead: (index: number) => void;
  updateSlot: (itemId: string, patch: Partial<Omit<PracticeSlot, 'item'>>) => void;
  /** Grades an answer server-side (or records a peek when `answer` is `null`). */
  grade: (itemId: string, answer: PracticeItemAnswer | null) => Promise<PracticeResponseResult>;
  runSampleCode: (itemId: string, language: string, source: string) => Promise<void>;
  /** Ends the session (counts toward the Study Streak) after pending answers are saved. */
  complete: () => Promise<void>;
}

const storageKey = (mode: AdaptivePracticeMode, topicId: string | null): string =>
  `topsprep_practice_session:${mode}:${topicId ?? 'all'}`;

function readStoredSessionId(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredSessionId(key: string, value: string | null): void {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Storage unavailable (private mode) — the session just won't resume across a reload.
  }
}

interface InitialSession {
  session: PracticeSessionSummary;
  items: StudentPracticeItem[];
  exhausted: boolean;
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
  topicId: string | null,
): Promise<InitialSession> {
  let session: PracticeSessionSummary | null = null;
  const storedId = readStoredSessionId(key);
  if (storedId) {
    session = await fetchPracticeSession(storedId).catch(() => null);
    if (session?.status !== 'IN_PROGRESS') session = null;
  }
  if (!session) {
    const started = await startPracticeSession(mode, topicId ?? undefined);
    writeStoredSessionId(key, started.id);
    session = await fetchPracticeSession(started.id);
  }
  const first = await fetchNextPracticeItems(session.id, PRACTICE_INITIAL_BATCH, []);
  return { session, items: first.items, exhausted: first.exhausted };
}

function toSlot(item: StudentPracticeItem): PracticeSlot {
  return {
    item,
    question: toPracticeQuestion(item),
    draft: '',
    diagramXml: null,
    notes: '',
    flagged: false,
    selfAssessment: null,
    result: null,
    pending: false,
  };
}

/**
 * @description Drives an adaptive Study Area/Zen session against the real backend: resumes this
 * tab's in-progress session for the same mode/topic (or starts one), keeps a short look-ahead of
 * routed items (`progress-sync/` re-routes every refill against freshly updated mastery), and
 * grades every answer server-side. Answer keys never reach the client before an answer or a
 * reveal — `grade(itemId, null)` is reveal-as-miss.
 * @param mode - `ZEN` (whole syllabus) or `STUDY_AREA` (one topic).
 * @param topicId - Required for `STUDY_AREA`, ignored for `ZEN`.
 */
export function useAdaptivePracticeSession(
  mode: AdaptivePracticeMode,
  topicId: string | null,
): AdaptivePracticeSession {
  const toast = useToast();
  const [status, setStatus] = useState<'pending' | 'error' | 'success'>('pending');
  const [error, setError] = useState<Error | null>(null);
  const [summary, setSummary] = useState<PracticeSessionSummary | null>(null);
  const [slots, setSlots] = useState<PracticeSlot[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const sessionIdRef = useRef<string | null>(null);
  const pendingGradesRef = useRef(new Set<Promise<PracticeResponseResult>>());
  const slotsRef = useRef<PracticeSlot[]>([]);
  const refillingRef = useRef(false);
  const exhaustedRef = useRef(false);
  // Mirrors for the stable callbacks below, which read the latest values without re-binding.
  useEffect(() => {
    slotsRef.current = slots;
    exhaustedRef.current = exhausted;
  }, [slots, exhausted]);
  const missingTopic = mode === 'STUDY_AREA' && !topicId;
  const key = storageKey(mode, mode === 'STUDY_AREA' ? topicId : null);

  useEffect(() => {
    if (missingTopic) return;
    let cancelled = false;

    const inflightKey = `${key}#${attempt}`;
    let start = inflightStarts.get(inflightKey);
    if (!start) {
      start = resumeOrStart(key, mode, mode === 'STUDY_AREA' ? topicId : null);
      inflightStarts.set(inflightKey, start);
      void start.finally(() => inflightStarts.delete(inflightKey)).catch(() => undefined);
    }

    start
      .then(({ session, items, exhausted: noMore }) => {
        if (cancelled) return;
        sessionIdRef.current = session.id;
        setSummary(session);
        setSlots(items.map(toSlot));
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
  }, [mode, topicId, key, attempt, missingTopic]);

  // A tab close / hard refresh never runs the exit handlers — finish the session anyway.
  useEffect(() => {
    const handlePageHide = (): void => {
      if (sessionIdRef.current) completePracticeSessionOnUnload(sessionIdRef.current);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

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
    (itemId: string, answer: PracticeItemAnswer | null): Promise<PracticeResponseResult> => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) throw new Error('No active session');
      updateSlot(itemId, { pending: true });

      const request = (async (): Promise<PracticeResponseResult> => {
        try {
          const result = answer
            ? await submitPracticeAnswer(sessionId, itemId, answer)
            : await revealPracticeItem(sessionId, itemId);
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
      })();
      pendingGradesRef.current.add(request);
      void request.then(
        () => pendingGradesRef.current.delete(request),
        () => pendingGradesRef.current.delete(request),
      );
      return request;
    },
    [toast, updateSlot],
  );

  const runSampleCode = useCallback(
    async (itemId: string, language: string, source: string): Promise<void> => {
      const slot = slotsRef.current.find((candidate) => candidate.item.id === itemId);
      const content = slot?.item.content;
      if (!content || content.type !== 'performance' || content.subtype !== 'CODING') return;
      const run = await runSampleTests(language, source, content.sampleTestCases);
      if (run.verdict === 'compilation-error') toast.error('Compilation error — check your code.');
      else if (run.verdict === 'queued') toast.info('The runner is busy — try again in a moment.');
      else toast.info(`${run.passedCount} / ${run.totalCount} sample tests passed.`);
    },
    [toast],
  );

  const complete = useCallback(async (): Promise<void> => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    await Promise.allSettled([...pendingGradesRef.current.values()]);
    sessionIdRef.current = null;
    writeStoredSessionId(key, null);
    try {
      await completePracticeSession(sessionId);
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Couldn't complete the session.");
    }
  }, [key, toast]);

  if (missingTopic) {
    return {
      status: 'error',
      error: new Error('Pick a topic from your Study Plan to start a Study Area session.'),
      summary: null,
      slots: [],
      exhausted: true,
      retry: () => undefined,
      ensureLookahead,
      updateSlot,
      grade,
      runSampleCode,
      complete,
    };
  }

  return {
    status,
    error,
    summary,
    slots,
    exhausted,
    retry: () => {
      setStatus('pending');
      setError(null);
      setAttempt((value) => value + 1);
    },
    ensureLookahead,
    updateSlot,
    grade,
    runSampleCode,
    complete,
  };
}
