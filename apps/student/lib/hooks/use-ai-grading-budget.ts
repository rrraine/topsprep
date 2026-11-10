'use client';

import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { AiGradingBudgetStatus } from '@topsprep/types';
import { fetchAiGradingBudget } from '../practice-api';

/**
 * @description Shared cache of `GET /student/practice/ai-budget` — the AI Grading Usage bar's
 * data, read by every surface that shows it (Zen/Targeted session header, Dashboard, Review tab)
 * so they agree on the same remaining count. Polled well inside the 10-minute window so the bar
 * and its reset countdown stay accurate without a manual reload.
 */
export function useAiGradingBudget(): UseQueryResult<AiGradingBudgetStatus> {
  return useQuery({
    queryKey: ['ai-grading-budget'],
    queryFn: ({ signal }) => fetchAiGradingBudget(signal),
    refetchInterval: 20_000,
  });
}
