'use client';

import { useToast } from '@topsprep/ui';
import type { PracticeSelfAssessment } from '@topsprep/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PracticeShortAnswerSession } from '../practice-short-answer-api';
import {
  fetchPracticeShortAnswerSession,
  saveNotes as saveNotesApi,
  saveShortAnswer as saveShortAnswerApi,
  setSelfAssessment as setSelfAssessmentApi,
  toggleFlag as toggleFlagApi,
} from '../practice-short-answer-api';

function sessionQueryKey(sessionId: string): readonly ['practice-short-answer', string] {
  return ['practice-short-answer', sessionId] as const;
}

export interface UsePracticeShortAnswerSessionResult {
  readonly query: ReturnType<typeof useQuery<PracticeShortAnswerSession>>;
  readonly saveAnswer: (questionId: string, value: string) => void;
  /** Mirrors the save mutation's own status — safe to read directly since the template only ever
   *  has one autosave in flight per field at a time (it flushes before switching questions). */
  readonly answerSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly saveNotes: (questionId: string, value: string) => void;
  readonly notesSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly toggleFlag: (questionId: string) => void;
  readonly setSelfAssessment: (questionId: string, value: PracticeSelfAssessment) => void;
}

/**
 * @description Wraps the Study Area/Zen Mode Short Answer session fetch and its four mutations
 * (save answer, save notes, toggle flag, self-assessment) in TanStack Query, against the stub
 * functions in `lib/practice-short-answer-api.ts`. Unlike Mock Exam, a failed save/flag/notes
 * mutation here surfaces a toast with a "Retry" action (Practice/Zen isn't required to stay quiet
 * mid-attempt the way Mock Exam is) — the inline "Saving…/Saved" indicator still covers the
 * success path, so nothing toasts on a successful save.
 */
export function usePracticeShortAnswerSession(
  sessionId: string,
): UsePracticeShortAnswerSessionResult {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queryKey = sessionQueryKey(sessionId);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchPracticeShortAnswerSession(sessionId),
  });

  const saveAnswerMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveShortAnswerApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeShortAnswerSession>(queryKey, (previous) =>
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
    onError: (_error, variables) => {
      toast.error("Couldn't save your answer.", {
        action: { label: 'Retry', onClick: () => saveAnswerMutation.mutate(variables) },
      });
    },
  });

  const saveNotesMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveNotesApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeShortAnswerSession>(queryKey, (previous) =>
        previous
          ? {
              ...previous,
              notes: {
                ...previous.notes,
                [variables.questionId]: {
                  value: variables.value,
                  savedAt: new Date().toISOString(),
                },
              },
            }
          : previous,
      );
    },
    onError: (_error, variables) => {
      toast.error("Couldn't save your note.", {
        action: { label: 'Retry', onClick: () => saveNotesMutation.mutate(variables) },
      });
    },
  });

  const toggleFlagMutation = useMutation({
    mutationFn: ({ questionId, flagged }: { questionId: string; flagged: boolean }) =>
      toggleFlagApi(sessionId, questionId, flagged),
    onMutate: async ({ questionId, flagged }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousSession = queryClient.getQueryData<PracticeShortAnswerSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeShortAnswerSession>(queryKey, {
          ...previousSession,
          flaggedQuestionIds: flagged
            ? [...new Set([...previousSession.flaggedQuestionIds, questionId])]
            : previousSession.flaggedQuestionIds.filter((id) => id !== questionId),
        });
      }
      return { previousSession };
    },
    onError: (_error, variables, context) => {
      if (context?.previousSession) queryClient.setQueryData(queryKey, context.previousSession);
      toast.error("Couldn't update the flag.", {
        action: { label: 'Retry', onClick: () => toggleFlagMutation.mutate(variables) },
      });
    },
  });

  const selfAssessmentMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: PracticeSelfAssessment }) =>
      setSelfAssessmentApi(sessionId, questionId, value),
    onMutate: async ({ questionId, value }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousSession = queryClient.getQueryData<PracticeShortAnswerSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeShortAnswerSession>(queryKey, {
          ...previousSession,
          selfAssessments: { ...previousSession.selfAssessments, [questionId]: value },
        });
      }
      return { previousSession };
    },
    onError: (_error, variables, context) => {
      if (context?.previousSession) queryClient.setQueryData(queryKey, context.previousSession);
      toast.error("Couldn't save your self-assessment.", {
        action: { label: 'Retry', onClick: () => selfAssessmentMutation.mutate(variables) },
      });
    },
  });

  return {
    query,
    saveAnswer: (questionId, value) => saveAnswerMutation.mutate({ questionId, value }),
    answerSaveStatus: saveAnswerMutation.status,
    saveNotes: (questionId, value) => saveNotesMutation.mutate({ questionId, value }),
    notesSaveStatus: saveNotesMutation.status,
    toggleFlag: (questionId) => {
      const flagged = query.data?.flaggedQuestionIds.includes(questionId) ?? false;
      toggleFlagMutation.mutate({ questionId, flagged: !flagged });
    },
    setSelfAssessment: (questionId, value) => selfAssessmentMutation.mutate({ questionId, value }),
  };
}
