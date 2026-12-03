'use client';

import type { PracticeConfig } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { isSimulationConfig } from '../../../lib/simulation-exam';
import { readPendingTargetedConfig } from '../../../lib/targeted-practice-config';
import { AdaptivePracticeHost } from '../_components/AdaptivePracticeHost';
import { SimulationExamHost } from '../_components/SimulationExamHost';

// The config never changes out from under this page once it's mounted — nothing to subscribe
// to (same reasoning as `useTheme`/`useSessionIdentity`'s NOOP_SUBSCRIBE).
const NOOP_SUBSCRIBE = (): (() => void) => () => {};
const readServerConfigSnapshot = (): null => null;

/**
 * @description A TARGETED session started from the Library's Practice setup page — same
 * `AdaptivePracticeHost` shell as Zen Mode (no forked UI), scoped to the `PracticeConfig` left in
 * `sessionStorage` by `/practice/setup`. Reached only by that page's "Start practice" button;
 * navigating here directly (or after the tab's storage was cleared) redirects back to the
 * Library instead of showing a blank session. The config read uses `useSyncExternalStore` (like
 * `useSessionIdentity`) rather than an effect + `setState`, so the server render and the client's
 * hydration render agree — there's nothing to read on the server — instead of mismatching.
 *
 * `config.timeLimitMin` (the Mock-style timer bar) and `config.check === 'end'` (withholding
 * feedback until the results review, Standards §6.17) are both handled inside
 * `AdaptivePracticeHost` itself. A TOPCIT Simulation Exam attempt (`simulationExamId` set) runs
 * the same session on the Mock Exam's screen instead (`SimulationExamHost`).
 */
export default function TargetedPracticePage(): React.JSX.Element | null {
  const router = useRouter();
  const config: PracticeConfig | null = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    readPendingTargetedConfig,
    readServerConfigSnapshot,
  );

  useEffect(() => {
    if (config === null) router.replace('/library');
  }, [config, router]);

  if (!config) return null;

  if (isSimulationConfig(config)) {
    return <SimulationExamHost config={config} exitDestination="/practice" />;
  }

  return (
    <AdaptivePracticeHost
      mode="TARGETED"
      config={config}
      exitDestination={config.practicalOnly ? '/practice' : '/library'}
    />
  );
}
