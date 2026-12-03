'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MockExamAttempt } from '@topsprep/types';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  MockExamClosedError,
  fetchMockExamAttempt,
  isPermanentSaveError,
  saveAnswer as saveAnswerApi,
  submitMockExam,
  toggleFlag as toggleFlagApi,
  type SubmitMockExamResult,
  type UnsavedAnswer,
} from '../mock-exam-api';
import { MockExamSaveQueue } from '../mock-exam-save-queue';

function mockExamQueryKey(attemptId: string): readonly ['mock-exam', string] {
  return ['mock-exam', attemptId] as const;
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
  /** Waits for every autosave to finish first. An answer that still could not be saved is sent
   *  along with the submit itself, so a bad connection never blocks or loses the exam. */
  readonly submit: () => Promise<SubmitMockExamResult>;
  readonly submitting: boolean;
}

/** The API accepts a JSON body of about 100 kB; unsaved answers beyond this many characters in
 *  total (large diagrams) are left out, smallest kept first, and grade as whatever is saved. */
const SUBMIT_UNSAVED_MAX_CHARS = 85_000;

function withinSubmitBodyLimit(answers: UnsavedAnswer[]): UnsavedAnswer[] {
  let total = 0;
  const kept: UnsavedAnswer[] = [];
  for (const answer of [...answers].sort((a, b) => a.value.length - b.value.length)) {
    if (total + answer.value.length > SUBMIT_UNSAVED_MAX_CHARS) continue;
    total += answer.value.length;
    kept.push(answer);
  }
  return kept;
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
        isPermanentError: isPermanentSaveError,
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
    mutationFn: async (): Promise<SubmitMockExamResult> => {
      // The last typed answer and the submit used to go out at the same moment, so the server
      // could grade before that answer landed. Wait for every save first; whatever still could
      // not be saved goes inside the submit request (capped to fit one request body).
      await queue.flush();
      const unsaved = withinSubmitBodyLimit(
        queue.unsavedAnswers().map((answer) => {
          const language = languageByQuestion.get(answer.questionId);
          return language ? { ...answer, language } : answer;
        }),
      );
      const result = await submitMockExam(attemptId, unsaved);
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
    submit: () => submitMutation.mutateAsync(),
    submitting: submitMutation.isPending,
  };
}
