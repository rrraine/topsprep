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
        <div className="flex flex-col gap-1.5" aria-busy="true">
          <div className="h-3 w-full animate-pulse rounded bg-[#dbeafe]" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-[#dbeafe]" />
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-[#1e3a8a]">{explanation}</p>
      )}
    </div>
  );
}
