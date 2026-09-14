'use client';

import { useToast } from '@topsprep/ui';
import type { PracticeSelfAssessment } from '@topsprep/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PracticeMcqSession } from '../practice-mcq-api';
import {
  fetchPracticeMcqSession,
  saveNotes as saveNotesApi,
  selectMcqOption as selectMcqOptionApi,
  setSelfAssessment as setSelfAssessmentApi,
  toggleFlag as toggleFlagApi,
} from '../practice-mcq-api';

function sessionQueryKey(sessionId: string): readonly ['practice-mcq', string] {
  return ['practice-mcq', sessionId] as const;
}

export interface UsePracticeMcqSessionResult {
  readonly query: ReturnType<typeof useQuery<PracticeMcqSession>>;
  readonly selectOption: (questionId: string, optionId: string) => void;
  /** Mirrors the select mutation's own status — safe to read directly since only one question is
   *  ever answerable at a time (options lock immediately after the first pick). */
  readonly answerSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly saveNotes: (questionId: string, value: string) => void;
  readonly notesSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly toggleFlag: (questionId: string) => void;
  readonly setSelfAssessment: (questionId: string, value: PracticeSelfAssessment) => void;
}

/**
 * @description Wraps the Study Area/Zen Mode MCQ session fetch and its four mutations (select
 * option, save notes, toggle flag, self-assessment) in TanStack Query, against the stub functions
 * in `lib/practice-mcq-api.ts`. Selecting an option is not optimistic — locking the option list
 * happens client-side the instant `<McqPractice />` calls this, so there's nothing to roll back
 * visually if the save itself fails; a failed save/notes/flag mutation still surfaces a toast with
 * a "Retry" action, same as Short Answer.
 */
export function usePracticeMcqSession(sessionId: string): UsePracticeMcqSessionResult {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queryKey = sessionQueryKey(sessionId);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchPracticeMcqSession(sessionId),
  });

  const selectOptionMutation = useMutation({
    mutationFn: ({ questionId, optionId }: { questionId: string; optionId: string }) =>
      selectMcqOptionApi(sessionId, questionId, optionId),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeMcqSession>(queryKey, (previous) =>
        previous
          ? {
              ...previous,
              answers: {
                ...previous.answers,
                [variables.questionId]: {
                  value: variables.optionId,
                  savedAt: new Date().toISOString(),
                },
              },
            }
          : previous,
      );
    },
    onError: (_error, variables) => {
      toast.error("Couldn't save your answer.", {
        action: { label: 'Retry', onClick: () => selectOptionMutation.mutate(variables) },
      });
    },
  });

  const saveNotesMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveNotesApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeMcqSession>(queryKey, (previous) =>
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
      const previousSession = queryClient.getQueryData<PracticeMcqSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeMcqSession>(queryKey, {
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
      const previousSession = queryClient.getQueryData<PracticeMcqSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeMcqSession>(queryKey, {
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
    selectOption: (questionId, optionId) => selectOptionMutation.mutate({ questionId, optionId }),
    answerSaveStatus: selectOptionMutation.status,
    saveNotes: (questionId, value) => saveNotesMutation.mutate({ questionId, value }),
    notesSaveStatus: saveNotesMutation.status,
    toggleFlag: (questionId) => {
      const flagged = query.data?.flaggedQuestionIds.includes(questionId) ?? false;
      toggleFlagMutation.mutate({ questionId, flagged: !flagged });
    },
    setSelfAssessment: (questionId, value) => selfAssessmentMutation.mutate({ questionId, value }),
  };
}
