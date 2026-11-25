'use client';

import type { SimulationExamOption } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { fetchSimulationExams } from '../simulation-exam-api';

export interface UseSimulationExamsResult {
  /** Startable exams — empty until loaded, on error, and while no paper is fully published. */
  exams: SimulationExamOption[];
  isLoading: boolean;
  error: Error | null;
}

/** @description Loads the startable Simulation Exams once on mount. */
export function useSimulationExams(): UseSimulationExamsResult {
  const [exams, setExams] = useState<SimulationExamOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchSimulationExams(controller.signal)
      .then((loaded) => {
        setExams(loaded);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught : new Error('Failed to load simulation exams'));
        setExams([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  return { exams, isLoading, error };
}
