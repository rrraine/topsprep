'use client';

import { useToast } from '@topsprep/ui';
import type { PracticeSelfAssessment } from '@topsprep/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PracticeProgrammingSession } from '../practice-programming-api';
import {
  fetchPracticeProgrammingSession,
  runCode as runCodeApi,
  saveCode as saveCodeApi,
  saveNotes as saveNotesApi,
  setSelfAssessment as setSelfAssessmentApi,
  submitCode as submitCodeApi,
  toggleFlag as toggleFlagApi,
} from '../practice-programming-api';

function sessionQueryKey(sessionId: string): readonly ['practice-programming', string] {
  return ['practice-programming', sessionId] as const;
}

export interface UsePracticeProgrammingSessionResult {
  readonly query: ReturnType<typeof useQuery<PracticeProgrammingSession>>;
  readonly saveCode: (questionId: string, value: string) => void;
  readonly codeSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly saveNotes: (questionId: string, value: string) => void;
  readonly notesSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly toggleFlag: (questionId: string) => void;
  readonly setSelfAssessment: (questionId: string, value: PracticeSelfAssessment) => void;
  readonly runCode: (questionId: string, language: string, source: string) => Promise<void>;
  readonly submitCode: (questionId: string, language: string, source: string) => Promise<void>;
}

/**
 * @description Wraps the Study Area/Zen Mode Programming session fetch and its mutations (save
 * code, save notes, toggle flag, self-assessment) in TanStack Query, against the stub functions
 * in `lib/practice-programming-api.ts`. `runCode`/`submitCode` are exposed directly (not as
 * `useMutation`s) since `<ProgrammingPractice />` needs to await them itself to drive its own
 * "queued past 10s" timeout — same toast-with-retry-on-error behavior as the other three hooks
 * for the persisted mutations.
 */
export function usePracticeProgrammingSession(
  sessionId: string,
): UsePracticeProgrammingSessionResult {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queryKey = sessionQueryKey(sessionId);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchPracticeProgrammingSession(sessionId),
  });

  const saveCodeMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveCodeApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeProgrammingSession>(queryKey, (previous) =>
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
      toast.error("Couldn't save your code.", {
        action: { label: 'Retry', onClick: () => saveCodeMutation.mutate(variables) },
      });
    },
  });

  const saveNotesMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveNotesApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeProgrammingSession>(queryKey, (previous) =>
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
      const previousSession = queryClient.getQueryData<PracticeProgrammingSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeProgrammingSession>(queryKey, {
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
      const previousSession = queryClient.getQueryData<PracticeProgrammingSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeProgrammingSession>(queryKey, {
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
    saveCode: (questionId, value) => saveCodeMutation.mutate({ questionId, value }),
    codeSaveStatus: saveCodeMutation.status,
    saveNotes: (questionId, value) => saveNotesMutation.mutate({ questionId, value }),
    notesSaveStatus: saveNotesMutation.status,
    toggleFlag: (questionId) => {
      const flagged = query.data?.flaggedQuestionIds.includes(questionId) ?? false;
      toggleFlagMutation.mutate({ questionId, flagged: !flagged });
    },
    setSelfAssessment: (questionId, value) => selfAssessmentMutation.mutate({ questionId, value }),
    runCode: (questionId, language, source) => runCodeApi(sessionId, questionId, language, source),
    submitCode: (questionId, language, source) =>
      submitCodeApi(sessionId, questionId, language, source),
  };
}
