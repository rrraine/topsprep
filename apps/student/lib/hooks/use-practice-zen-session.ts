'use client';

import { useToast } from '@topsprep/ui';
import type { PracticeSelfAssessment } from '@topsprep/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PracticeZenSession } from '../practice-zen-api';
import {
  fetchPracticeZenSession,
  runCode as runCodeApi,
  saveAnswer as saveAnswerApi,
  saveDiagram as saveDiagramApi,
  saveNotes as saveNotesApi,
  setSelfAssessment as setSelfAssessmentApi,
  submitCode as submitCodeApi,
  toggleFlag as toggleFlagApi,
} from '../practice-zen-api';

function sessionQueryKey(sessionId: string): readonly ['practice-zen', string] {
  return ['practice-zen', sessionId] as const;
}

export interface UsePracticeZenSessionResult {
  readonly query: ReturnType<typeof useQuery<PracticeZenSession>>;
  readonly saveAnswer: (questionId: string, value: string) => void;
  readonly answerSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  /** Question id the last `saveAnswer` call targeted, or `undefined` before any call this
   *  session. The mixed session page switches between two full-remounting templates (MCQ ↔ Short
   *  Answer) as the student navigates, so — unlike the single-type Short Answer/MCQ hooks, where
   *  the same component instance stays mounted across questions — `answerSaveStatus` alone isn't
   *  enough to know whether it describes the question currently on screen: a freshly-mounted
   *  template's first render can otherwise pick up a stale "saved" from whatever question was
   *  last saved under the *other* template. Callers should only trust `answerSaveStatus` when
   *  this matches the question they're rendering, and treat it as idle otherwise. */
  readonly answerSaveTargetQuestionId: string | undefined;
  readonly saveDiagram: (questionId: string, xml: string) => void;
  readonly saveNotes: (questionId: string, value: string) => void;
  readonly notesSaveStatus: 'idle' | 'pending' | 'error' | 'success';
  /** Same caveat as `answerSaveTargetQuestionId`, for the notes mutation. */
  readonly notesSaveTargetQuestionId: string | undefined;
  readonly toggleFlag: (questionId: string) => void;
  readonly setSelfAssessment: (questionId: string, value: PracticeSelfAssessment) => void;
  /** Only Programming items call these — exposed directly (not as `useMutation`s) since
   *  `<ProgrammingPractice />` awaits them itself to drive its own "queued past 10s" timeout. */
  readonly runCode: (questionId: string, language: string, source: string) => Promise<void>;
  readonly submitCode: (questionId: string, language: string, source: string) => Promise<void>;
}

/**
 * @description Wraps the combined-type Zen Mode session fetch and its mutations (save answer,
 * save diagram, save notes, toggle flag, self-assessment) in TanStack Query, against the stub
 * functions in `lib/practice-zen-api.ts`. `saveAnswer` is deliberately type-agnostic — the host
 * page decides whether `value` is an MCQ option id, Short Answer free text, or a `'done'`
 * sentinel (Diagramming) depending on `question.type`, since this hook (like the API stub
 * underneath it) doesn't need to care. `saveDiagram` is separate since it carries XML rather than
 * the answer map's plain string value. Same toast-with-retry-on-error behavior as the single-type
 * Short Answer/MCQ/Diagramming hooks.
 */
export function usePracticeZenSession(sessionId: string): UsePracticeZenSessionResult {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queryKey = sessionQueryKey(sessionId);

  const query = useQuery({
    queryKey,
    queryFn: () => fetchPracticeZenSession(sessionId),
  });

  const saveAnswerMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveAnswerApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeZenSession>(queryKey, (previous) =>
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

  const saveDiagramMutation = useMutation({
    mutationFn: ({ questionId, xml }: { questionId: string; xml: string }) =>
      saveDiagramApi(sessionId, questionId, xml),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeZenSession>(queryKey, (previous) =>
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

  const saveNotesMutation = useMutation({
    mutationFn: ({ questionId, value }: { questionId: string; value: string }) =>
      saveNotesApi(sessionId, questionId, value),
    onSuccess: (_result, variables) => {
      queryClient.setQueryData<PracticeZenSession>(queryKey, (previous) =>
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
      const previousSession = queryClient.getQueryData<PracticeZenSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeZenSession>(queryKey, {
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
      const previousSession = queryClient.getQueryData<PracticeZenSession>(queryKey);
      if (previousSession) {
        queryClient.setQueryData<PracticeZenSession>(queryKey, {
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
    answerSaveTargetQuestionId: saveAnswerMutation.variables?.questionId,
    saveDiagram: (questionId, xml) => saveDiagramMutation.mutate({ questionId, xml }),
    saveNotes: (questionId, value) => saveNotesMutation.mutate({ questionId, value }),
    notesSaveStatus: saveNotesMutation.status,
    notesSaveTargetQuestionId: saveNotesMutation.variables?.questionId,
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
