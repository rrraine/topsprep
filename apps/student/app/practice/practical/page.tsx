'use client';

import { PbButton, PebbleStudentShell } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  readStoredSessionId,
  storageKey,
  writeStoredSessionId,
} from '../../../lib/hooks/use-adaptive-practice-session';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';
import { fetchPracticeSession } from '../../../lib/practice-routing-api';
import { StartPracticeSessionError, startPracticeSession } from '../../../lib/practice-session-api';
import { buildPracticalPlaygroundConfig } from '../../../lib/practical-playground';
import { writePendingTargetedConfig } from '../../../lib/targeted-practice-config';

type StartState = 'starting' | 'empty' | 'error';

const NO_PRACTICAL_MESSAGE = 'No practical questions are available yet';

/**
 * @description Starts a Practical Playground: creates (or resumes this tab's open) TARGETED
 * session with the practical-only config, hands the config to the existing targeted flow, and
 * redirects to `/practice/targeted`, which opens that session. The session is created here —
 * not in the host — so a "no practical questions yet" 400 can show an empty state with a way
 * back to Review instead of a generic session error. A ref guard keeps React StrictMode's
 * double effect run from creating two sessions.
 */
export default function PracticalPlaygroundStartPage(): React.JSX.Element {
  const router = useRouter();
  const shellProps = useStudentShellProps('practice');
  const [state, setState] = useState<StartState>('starting');
  const startedRef = useRef(false);

  const start = useCallback(async (): Promise<void> => {
    setState('starting');
    const config = buildPracticalPlaygroundConfig();
    try {
      const key = storageKey('TARGETED', config);
      const storedId = readStoredSessionId(key);
      let resumable = false;
      if (storedId) {
        const existing = await fetchPracticeSession(storedId).catch(() => null);
        resumable = existing?.status === 'IN_PROGRESS';
      }
      if (!resumable) {
        const started = await startPracticeSession('TARGETED', config);
        writeStoredSessionId(key, started.id);
      }
      writePendingTargetedConfig(config);
      router.replace('/practice/targeted');
    } catch (caught: unknown) {
      const noQuestions =
        caught instanceof StartPracticeSessionError &&
        caught.status === 400 &&
        caught.serverMessage === NO_PRACTICAL_MESSAGE;
      setState(noQuestions ? 'empty' : 'error');
    }
  }, [router]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void start();
  }, [start]);

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        {state === 'starting' ? (
          <p role="status" className="text-[15px] font-bold text-pb-ink">
            Setting up your Practical Playground…
          </p>
        ) : (
          <>
            <p className="text-[15px] font-bold text-pb-ink">
              {state === 'empty'
                ? 'No practical questions are available yet.'
                : "Couldn't start your Practical Playground."}
            </p>
            <p className="max-w-sm text-[12px] text-pb-muted">
              {state === 'empty'
                ? 'Practical tasks are added by your admins — check back soon.'
                : 'Something went wrong on our side. Try again in a moment.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {state === 'error' ? (
                <PbButton variant="primary" onClick={() => void start()}>
                  Retry
                </PbButton>
              ) : null}
              <PbButton variant="secondary" onClick={() => router.push('/practice')}>
                Back to Review
              </PbButton>
            </div>
          </>
        )}
      </div>
    </PebbleStudentShell>
  );
}
