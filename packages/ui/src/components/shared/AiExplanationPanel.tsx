import { OwlLoaderV2 } from './OwlLoaderV2';
import { ProgressBar } from './ProgressBar';

export type AiExplanationStatus = 'idle' | 'loading' | 'loaded';

export interface AiExplanationPanelProps {
  readonly status: AiExplanationStatus;
  /** Set once `status` is `'loaded'` — always a usable string, real or the Gateway's own
   *  fallback message, never blank. */
  readonly explanation: string | null;
}

/**
 * @description Renders the AI Gateway's per-item explanation (SP1-86) — a short paragraph
 * generated from the item and the student's own answer, shown alongside (not replacing) the
 * item's authored rationale text above it. `AiGatewayService.explainItem` never throws, so there
 * is no separate error state to render here: a timed-out/failed call still resolves with a
 * friendly fallback string, which renders exactly like a real explanation would.
 */
export function AiExplanationPanel({
  status,
  explanation,
}: AiExplanationPanelProps): React.JSX.Element | null {
  if (status === 'idle') return null;

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-[#dbeafe] bg-[#eff6ff] p-3">
      <p className="text-[10px] font-bold tracking-wider text-[#1447e6] uppercase">
        AI Explanation
      </p>
      {status === 'loading' ? (
        <div className="flex min-h-16 items-center gap-3">
          {/* OwlLoaderV2's default cream/gold pair assumes a dark host — invisible against this
              panel's pale blue. Swap to a navy-dark line color and a darker amber pupil so it
              actually reads here. */}
          <OwlLoaderV2
            state="processing"
            size={48}
            lineColor="var(--color-navy-dark)"
            accent="#DBA018"
          />
          <ProgressBar
            variant="indeterminate"
            aria-label="Generating AI explanation"
            className="flex-1"
          />
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-[#1e3a8a]">{explanation}</p>
      )}
    </div>
  );
}
