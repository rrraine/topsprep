'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MockExamAttempt } from '@topsprep/types';
import {
  MockExamClosedError,
  fetchMockExamAttempt,
  saveAnswer as saveAnswerApi,
  submitMockExam,
  toggleFlag as toggleFlagApi,
  type SubmitMockExamResult,
} from '../mock-exam-api';

function mockExamQueryKey(attemptId: string): readonly ['mock-exam', string] {
  return ['mock-exam', attemptId] as const;
}

export interface UseMockExamAttemptResult {
  readonly query: ReturnType<typeof useQuery<MockExamAttempt>>;
  readonly saveAnswer: (questionId: string, value: string) => void;
  /** Mirrors the save mutation's own status — safe to read directly since the shell only ever
   *  has one autosave in flight at a time (it flushes before switching questions). */
  readonly saveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly toggleFlag: (questionId: string) => void;
  readonly submit: () => Promise<SubmitMockExamResult>;
  readonly submitting: boolean;
}

/**
 * @description Wraps the Mock Exam attempt fetch and its three mutations (save answer, toggle
 * flag, submit) in TanStack Query, against the real Mock Exam routes in `lib/mock-exam-api.ts`. Flag
 * toggling is optimistic (the sidebar's Flagged state updates immediately, rolled back on
 * failure) since it's a low-stakes, instantly-reversible action; answer saving is not optimistic
 * — the shell's own local draft state already gives immediate visual feedback while the mutation
 * is in flight.
 */
export function useMockExamAttempt(attemptId: string): UseMockExamAttemptResult {
  const queryClient = useQueryClient();
  const queryKey = mockExamQueryKey(attemptId);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchMockExamAttempt(attemptId),
    // A closed attempt won't reopen on retry, and refetching mid-exam would reset the shell's
    // local drafts — the attempt loads once.
    retry: (failureCount, error) => !(error instanceof MockExamClosedError) && failureCount < 2,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });

  const saveAnswerMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveAnswerApi(attemptId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<MockExamAttempt>(queryKey, (previous) =>
        previous
          ? {
              ...previous,
              answers: {
                ...previous.answers,
                [variables.questionId]: {
                  value: variables.value,
                  savedAt: new Date().toISOString(),
                },
              },
            }
          : previous,
      );
    },
  });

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
    mutationFn: () => submitMockExam(attemptId),
  });

  return {
    query,
    saveAnswer: (questionId, value) => saveAnswerMutation.mutate({ questionId, value }),
    saveStatus: saveAnswerMutation.status,
    toggleFlag: (questionId) => {
      const flagged = query.data?.flaggedQuestionIds.includes(questionId) ?? false;
      toggleFlagMutation.mutate({ questionId, flagged: !flagged });
    },
    submit: () => submitMutation.mutateAsync(),
    submitting: submitMutation.isPending,
  };
}
