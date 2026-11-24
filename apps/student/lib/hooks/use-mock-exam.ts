'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MockExamAttempt } from '@topsprep/types';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  MockExamClosedError,
  fetchMockExamAttempt,
  saveAnswer as saveAnswerApi,
  submitMockExam,
  toggleFlag as toggleFlagApi,
  type SubmitMockExamResult,
} from '../mock-exam-api';
import { MockExamSaveQueue } from '../mock-exam-save-queue';

function mockExamQueryKey(attemptId: string): readonly ['mock-exam', string] {
  return ['mock-exam', attemptId] as const;
}

/** Thrown by `submit` when some answers are still not on the server — the student is told
 *  instead of those answers being silently graded as blank. */
export class UnsavedAnswersError extends Error {
  constructor(readonly unsavedCount: number) {
    super(`${unsavedCount} answer(s) could not be saved`);
  }
}

export interface UseMockExamAttemptResult {
  readonly query: ReturnType<typeof useQuery<MockExamAttempt>>;
  /** `language` is for code answers only — it is saved together with the code. */
  readonly saveAnswer: (questionId: string, value: string, language?: string) => void;
  /** Across all questions: `error` while ANY answer is not saved, `pending` while any save is in
   *  flight or retrying, `success` once everything typed is on the server. */
  readonly saveStatus: 'idle' | 'pending' | 'error' | 'success';
  /** How many answers are not on the server and have stopped retrying on their own. */
  readonly failedSaveCount: number;
  /** Tries every failed answer again (the banner's "Retry" button). */
  readonly retryFailedSaves: () => void;
  readonly toggleFlag: (questionId: string) => void;
  /** Waits for every autosave to finish first. Unless `force` (time is up), refuses with
   *  `UnsavedAnswersError` while an answer is still unsaved. */
  readonly submit: (options?: { force?: boolean }) => Promise<SubmitMockExamResult>;
  readonly submitting: boolean;
}

function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * @description Wraps the Mock Exam attempt fetch and its mutations (save answer, toggle flag,
 * submit) in TanStack Query, against the real Mock Exam routes in `lib/mock-exam-api.ts`. Answers
 * go through a `MockExamSaveQueue` (ordered per question, retried with waiting, kept in browser
 * storage until confirmed) and the cached attempt is updated the moment the student types, so
 * returning to a question always shows their latest text even if its save is still retrying.
 * Flag toggling is optimistic (rolled back on failure).
 */
export function useMockExamAttempt(attemptId: string): UseMockExamAttemptResult {
  const queryClient = useQueryClient();
  const queryKey = mockExamQueryKey(attemptId);
  const [, rerender] = useReducer((tick: number) => tick + 1, 0);
  // The newest language per code question; the save queue only carries text, so the language is
  // looked up here at send time (a retry therefore always sends the latest one).
  const [languageByQuestion] = useState(() => new Map<string, string>());

  const [queue] = useState(
    () =>
      new MockExamSaveQueue({
        attemptId,
        save: (questionId, value) =>
          saveAnswerApi(attemptId, questionId, value, languageByQuestion.get(questionId)),
        isPermanentError: (error) => error instanceof MockExamClosedError,
        storage: browserStorage(),
        onChange: rerender,
      }),
  );

  const query = useQuery({
    queryKey,
    queryFn: () => fetchMockExamAttempt(attemptId),
    // A closed attempt won't reopen on retry, and refetching mid-exam would reset the shell's
    // local drafts — the attempt loads once.
    retry: (failureCount, error) => !(error instanceof MockExamClosedError) && failureCount < 2,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });

  const patchAnswer = useCallback(
    (questionId: string, value: string, language?: string): void => {
      queryClient.setQueryData<MockExamAttempt>(queryKey, (previous) =>
        previous
          ? {
              ...previous,
              answers: {
                ...previous.answers,
                [questionId]: {
                  value,
                  ...(language ? { language } : {}),
                  savedAt: new Date().toISOString(),
                },
              },
            }
          : previous,
      );
    },
    // `queryKey` is rebuilt each render from `attemptId`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, attemptId],
  );

  // Answers typed in an earlier visit that never reached the server (closed tab, dead connection)
  // are put back in the cache and queued again — once, when the attempt first loads.
  const restoredFor = useRef<string | null>(null);
  const loadedAttemptId = query.data?.id ?? null;
  useEffect(() => {
    if (!query.data || restoredFor.current === attemptId) return;
    restoredFor.current = attemptId;
    const known = new Set(query.data.questions.map((question) => question.id));
    for (const [questionId, value] of Object.entries(queue.readStoredDrafts())) {
      if (!known.has(questionId) || query.data.answers[questionId]?.value === value) continue;
      const language = query.data.answers[questionId]?.language;
      if (language) languageByQuestion.set(questionId, language);
      patchAnswer(questionId, value, language);
      queue.enqueue(questionId, value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedAttemptId]);

  const toggleFlagMutation = useMutation({
    mutationFn: ({ questionId, flagged }: { questionId: string; flagged: boolean }) =>
      toggleFlagApi(attemptId, questionId, flagged),
    onMutate: async ({ questionId, flagged }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousAttempt = queryClient.getQueryData<MockExamAttempt>(queryKey);
      if (previousAttempt) {
        queryClient.setQueryData<MockExamAttempt>(queryKey, {
          ...previousAttempt,
          flaggedQuestionIds: flagged
            ? [...new Set([...previousAttempt.flaggedQuestionIds, questionId])]
            : previousAttempt.flaggedQuestionIds.filter((id) => id !== questionId),
        });
      }
      return { previousAttempt };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousAttempt) queryClient.setQueryData(queryKey, context.previousAttempt);
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (force: boolean): Promise<SubmitMockExamResult> => {
      // The last typed answer and the submit used to go out at the same moment, so the server
      // could grade before that answer landed. Wait for every save first.
      const unsaved = await queue.flush();
      if (unsaved.length > 0 && !force) throw new UnsavedAnswersError(unsaved.length);
      const result = await submitMockExam(attemptId);
      queue.clearStoredDrafts();
      return result;
    },
  });

  const snapshot = queue.snapshot();
  const saveStatus: UseMockExamAttemptResult['saveStatus'] =
    snapshot.failedQuestionIds.length > 0
      ? 'error'
      : snapshot.saving > 0
        ? 'pending'
        : snapshot.hasSaved
          ? 'success'
          : 'idle';

  return {
    query,
    saveAnswer: (questionId, value, language) => {
      if (language) languageByQuestion.set(questionId, language);
      patchAnswer(questionId, value, language);
      queue.enqueue(questionId, value);
    },
    saveStatus,
    failedSaveCount: snapshot.failedQuestionIds.length,
    retryFailedSaves: () => queue.retryFailed(),
    toggleFlag: (questionId) => {
      const flagged = query.data?.flaggedQuestionIds.includes(questionId) ?? false;
      toggleFlagMutation.mutate({ questionId, flagged: !flagged });
    },
    submit: (options) => submitMutation.mutateAsync(options?.force ?? false),
    submitting: submitMutation.isPending,
  };
}
