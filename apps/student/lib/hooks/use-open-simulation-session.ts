'use client';

import type { OpenSimulationSession } from '@topsprep/types';
import { useCallback, useEffect, useState } from 'react';
import { abandonSimulationSession, fetchOpenSimulationSession } from '../simulation-exam-api';
import { configForOpenAttempt } from '../simulation-exam';
import { writePendingTargetedConfig } from '../targeted-practice-config';
import { storageKey, writeStoredSessionId } from './use-adaptive-practice-session';

export interface UseOpenSimulationSessionResult {
  /** The student's open attempt — `null` while loading, on error, and when there is none. */
  open: OpenSimulationSession | null;
  isLoading: boolean;
  /** Re-reads the open attempt (after a start was refused because one already exists). */
  refresh: () => Promise<void>;
  /** Points the session host at this attempt so `/practice/targeted` reopens it with its answers. */
  prepareResume: (attempt: OpenSimulationSession) => void;
  /** "Start over": abandons the attempt on the server and forgets it here. Throws on failure. */
  startOver: (attempt: OpenSimulationSession) => Promise<void>;
}

/**
 * @description Loads the student's open Simulation Exam attempt once on mount so the Review card
 * and options page can offer "Resume attempt" and "Start over" instead of silently closing it.
 */
export function useOpenSimulationSession(): UseOpenSimulationSessionResult {
  const [open, setOpen] = useState<OpenSimulationSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchOpenSimulationSession(controller.signal)
      .then((attempt) => setOpen(attempt))
      .catch(() => setOpen(null))
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      setOpen(await fetchOpenSimulationSession());
    } catch {
      setOpen(null);
    }
  }, []);

  const prepareResume = useCallback((attempt: OpenSimulationSession): void => {
    const config = configForOpenAttempt(attempt);
    writeStoredSessionId(storageKey('TARGETED', config), attempt.id);
    writePendingTargetedConfig(config);
  }, []);

  const startOver = useCallback(async (attempt: OpenSimulationSession): Promise<void> => {
    await abandonSimulationSession(attempt.id);
    writeStoredSessionId(storageKey('TARGETED', configForOpenAttempt(attempt)), null);
    setOpen(null);
  }, []);

  return { open, isLoading, refresh, prepareResume, startOver };
}
