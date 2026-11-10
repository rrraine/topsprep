'use client';

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { MockExamEligibility } from '@topsprep/types';
import { fetchMockExamEligibility } from '../mock-exam-api';

/**
 * @description Shared cache of `GET /student/mock-exam/eligibility` — every entry point (the
 * Review tab's Mock Exam card, Dashboard, Progress, and the Mock Exam onboarding page) reads the
 * same query so they agree on whether a fresh attempt can start right now, including the
 * post-submission cooldown, without each page fetching it separately. Polled so a cooldown clears
 * on its own without a manual reload.
 */
export function useMockExamEligibility(): UseQueryResult<MockExamEligibility> {
  return useQuery({
    queryKey: ['mock-exam', 'eligibility'],
    queryFn: () => fetchMockExamEligibility(),
    refetchInterval: 30_000,
  });
}
