'use client';

import { useToast } from '@topsprep/ui';
import type { PracticeSelfAssessment } from '@topsprep/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PracticeDiagrammingSession } from '../practice-diagramming-api';
import {
  fetchPracticeDiagrammingSession,
  saveDiagram as saveDiagramApi,
  saveNotes as saveNotesApi,
  setMarkedAsDone as setMarkedAsDoneApi,
  setSelfAssessment as setSelfAssessmentApi,
  toggleFlag as toggleFlagApi,
} from '../practice-diagramming-api';

function sessionQueryKey(sessionId: string): readonly ['practice-diagramming', string] {
  return ['practice-diagramming', sessionId] as const;
}

export interface UsePracticeDiagrammingSessionResult {
  readonly query: ReturnType<typeof useQuery<PracticeDiagrammingSession>>;
  readonly saveDiagram: (questionId: string, xml: string) => void;
  readonly setMarkedAsDone: (questionId: string, done: boolean) => void;
  readonly markAsDoneSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly markAsDoneTargetQuestionId: string | undefined;
  readonly saveNotes: (questionId: string, value: string) => void;
  readonly notesSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  readonly notesSaveTargetQuestionId: string | undefined;
  readonly toggleFlag: (questionId: string) => void;
  readonly setSelfAssessment: (questionId: string, value: PracticeSelfAssessment) => void;
}

/**
 * @description Wraps the Study Area/Zen Mode Diagramming session fetch and its mutations (save
 * diagram, mark as done, save notes, toggle flag, self-assessment) in TanStack Query, against the
 * stub functions in `lib/practice-diagramming-api.ts`. Same toast-with-retry-on-error behavior as
 * the Short Answer/MCQ hooks. Exposes `*TargetQuestionId` alongside the mark-as-done and notes
 * save statuses — this hook backs both the single-type demo page and the combined mixed-type Zen
 * page, and the mixed page needs them to gate its save indicators correctly across a type switch
 * (see `answerSaveTargetQuestionId`'s doc comment on `use-practice-zen-session.ts` for why).
 */
export function usePracticeDiagrammingSession(
  sessionId: string,
): UsePracticeDiagrammingSessionResult {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queryKey = sessionQueryKey(sessionId);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchPracticeDiagrammingSession(sessionId),
  });

  const saveDiagramMutation = useMutation({
    mutationFn: ({ questionId, xml }: { questionId: string; xml: string }) =>
      saveDiagramApi(sessionId, questionId, xml),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeDiagrammingSession>(queryKey, (previous) =>
        previous
          ? {
              ...previous,
              diagrams: { ...previous.diagrams, [variables.questionId]: variables.xml },
            }
          : previous,
      );
    },
    onError: (_error, variables) => {
      toast.error("Couldn't save your diagram.", {
        action: { label: 'Retry', onClick: () => saveDiagramMutation.mutate(variables) },
      });
    },
  });

  const markAsDoneMutation = useMutation({
    mutationFn: ({ questionId, done }: { questionId: string; done: boolean }) =>
      setMarkedAsDoneApi(sessionId, questionId, done),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeDiagrammingSession>(queryKey, (previous) =>
        previous
          ? {
              ...previous,
              answers: {
                ...previous.answers,
                [variables.questionId]: {
                  value: variables.done ? 'done' : '',
                  savedAt: new Date().toISOString(),
                },
              },
            }
          : previous,
      );
    },
    onError: (_error, variables) => {
      toast.error("Couldn't update your progress.", {
        action: { label: 'Retry', onClick: () => markAsDoneMutation.mutate(variables) },
      });
    },
  });

  const saveNotesMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveNotesApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeDiagrammingSession>(queryKey, (previous) =>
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
      const previousSession = queryClient.getQueryData<PracticeDiagrammingSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeDiagrammingSession>(queryKey, {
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
      const previousSession = queryClient.getQueryData<PracticeDiagrammingSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeDiagrammingSession>(queryKey, {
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
    saveDiagram: (questionId, xml) => saveDiagramMutation.mutate({ questionId, xml }),
    setMarkedAsDone: (questionId, done) => markAsDoneMutation.mutate({ questionId, done }),
    markAsDoneSaveStatus: markAsDoneMutation.status,
    markAsDoneTargetQuestionId: markAsDoneMutation.variables?.questionId,
    saveNotes: (questionId, value) => saveNotesMutation.mutate({ questionId, value }),
    notesSaveStatus: saveNotesMutation.status,
    notesSaveTargetQuestionId: saveNotesMutation.variables?.questionId,
    toggleFlag: (questionId) => {
      const flagged = query.data?.flaggedQuestionIds.includes(questionId) ?? false;
      toggleFlagMutation.mutate({ questionId, flagged: !flagged });
    },
    setSelfAssessment: (questionId, value) => selfAssessmentMutation.mutate({ questionId, value }),
  };
}
