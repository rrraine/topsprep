'use client';

import { useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useToast, type PreAssessmentAnswers } from '@topsprep/ui';
import type { DiagnosticBaselineResult, StudentPracticeItem } from '@topsprep/types';
import {
  fetchDiagnosticItems,
  submitDiagnosticResponses,
  type DiagnosticResponsePayload,
} from '../diagnostic-assessment-api';
import { completePracticeSession, startPracticeSession } from '../practice-session-api';

const SESSION_QUERY_KEY = ['diagnostic-session'] as const;

export interface SubmitDiagnosticOptions {
  onSuccess?: (result: DiagnosticBaselineResult) => void;
}

export interface UseDiagnosticAssessmentResult {
  items: StudentPracticeItem[];
  isLoading: boolean;
  isEmpty: boolean;
  /** Session-start or item-fetch failed — show a retry UI, never render the quiz with 0 items. */
  isError: boolean;
  retry: () => void;
  submit: (answers: PreAssessmentAnswers, options?: SubmitDiagnosticOptions) => void;
  submitStatus: 'idle' | 'pending' | 'error' | 'success';
}

/**
 * @description Starts a Diagnostic practice session, fetches its real MCQ item set, and exposes a
 * submit mutation that grades the student's answers server-side (never client-side — see
 * `docs/TO-RESOLVE.md` #38) and seeds the mastery baseline that feeds `/study-plan`. Submitting
 * *is* completing the diagnostic for mastery purposes, but `completePracticeSession` is still
 * called afterward, best-effort, so the Study Streak credits the attempt too — same as every other
 * practice mode.
 */
export function useDiagnosticAssessment(): UseDiagnosticAssessmentResult {
  const toast = useToast();
  // The onSuccess for the *current* attempt — read by the mutation's own onSuccess handler so a
  // Retry (which re-invokes the mutation directly, not through `submit`) still triggers it. Without
  // this, a submit that fails once but succeeds on retry would silently strand the student on the
  // quiz screen with no navigation, even though their answers were recorded.
  const latestSubmitOptions = useRef<SubmitDiagnosticOptions>({});

  const sessionQuery = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: () => startPracticeSession('DIAGNOSTIC'),
    staleTime: Infinity, // one session per attempt — never silently refetched mid-quiz
  });
  const sessionId = sessionQuery.data?.id;

  const itemsQuery = useQuery({
    queryKey: ['diagnostic-items', sessionId],
    queryFn: () => fetchDiagnosticItems(sessionId!),
    enabled: sessionId !== undefined,
    // The item set is sampled once per session — a background refetch (e.g. on window refocus)
    // must never silently swap it out from under the student's in-progress answers.
    staleTime: Infinity,
  });

  const submitMutation = useMutation({
    mutationFn: async (answers: PreAssessmentAnswers) => {
      if (!sessionId) throw new Error('Diagnostic session has not started yet');
      const responses: DiagnosticResponsePayload[] = Object.entries(answers).map(
        ([itemId, selectedOptionId]) => ({ itemId, selectedOptionId }),
      );
      const result = await submitDiagnosticResponses(sessionId, responses);
      await completePracticeSession(sessionId).catch(() => {
        // Best-effort, same as every other completePracticeSession call-site — the Study Streak
        // just won't credit this attempt if it fails; the mastery baseline above already landed.
      });
      return result;
    },
    onSuccess: (result) => latestSubmitOptions.current.onSuccess?.(result),
    onError: (_error, answers) => {
      toast.error("Couldn't submit your diagnostic assessment.", {
        action: { label: 'Retry', onClick: () => submitMutation.mutate(answers) },
      });
    },
  });

  return {
    items: itemsQuery.data ?? [],
    isLoading: sessionQuery.isLoading || itemsQuery.isLoading,
    isEmpty: itemsQuery.isSuccess && itemsQuery.data.length === 0,
    isError: sessionQuery.isError || itemsQuery.isError,
    retry: () => {
      sessionQuery.refetch();
      itemsQuery.refetch();
    },
    submit: (answers, options) => {
      latestSubmitOptions.current = options ?? {};
      submitMutation.mutate(answers);
    },
    submitStatus: submitMutation.status,
  };
}
