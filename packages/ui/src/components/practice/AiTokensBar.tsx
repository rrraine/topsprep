import { useEffect, useState } from 'react';

export interface AiTokensBarProps {
  /** AI-graded answers left in the current window (`AiGradingBudgetStatus.remaining`). */
  readonly remaining: number;
  /** The window's total allowance. */
  readonly limit: number;
  /** `remaining / limit`, 0-100 — what the bar fills to. */
  readonly percentRemaining: number;
  /** Seconds until the window resets, as of the last fetch — ticks down locally from here. */
  readonly resetsInSeconds: number;
  /** `AiGradingBudgetStatus.available` — `false` once the AI Gateway's own quota is exhausted
   *  app-wide. Replaces the whole bar with a fixed dark-gray "not available" state (ignoring
   *  `remaining`/`limit`/`percentRemaining`/`resetsInSeconds`) regardless of how much of this
   *  account's own budget is left, since spending it wouldn't do anything right now. Defaults
   *  to `true` so existing callers that haven't threaded it through yet keep their current bar. */
  readonly available?: boolean;
  /** The session header's tight inline pill instead of the fuller card (Dashboard, Review tab). */
  readonly compact?: boolean;
  /** The long, thin full-width strip (Dashboard: between the countdown row and Focus area;
   *  Review: between the header and the mode cards) — label, bar and counts laid out in one
   *  slim row instead of the fuller card's stacked block. Takes precedence over `compact`. */
  readonly strip?: boolean;
  readonly className?: string;
}

/** `M:SS` — the window is 10 minutes, so minutes can run to two digits. */
function formatReset(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** The fill never changes color — only its width shrinks as the budget depletes, down to 0. */
const FILL_TONE = 'bg-pb-green-700';
/** The "AI is not available" fill — the same disabled-gray token `QuestionBox` uses for an
 *  inactive/viewed tile, always full width (the bar isn't measuring a budget in this state). */
const UNAVAILABLE_FILL_TONE = 'bg-pb-disabled';
const UNAVAILABLE_LABEL = 'AI is not available right now. Please try again later.';

/**
 * @description "AI Grading Usage" — the Zen/Targeted AI-grading budget's tokens-left bar, shown
 * in the session header (`compact`), Dashboard and Review tab (`strip`, a full-width row between
 * sections). Always a dark green fill (`FILL_TONE`) — only its width shrinks as the budget
 * depletes, down to 0; it never changes color. Ticks its reset countdown down locally every
 * second off the last-fetched `resetsInSeconds` (same pattern as
 * `MockExamCooldownChip`'s `cooldownEndsAt`), so the clock moves without polling the server for
 * it — `useAiGradingBudget`'s own poll is what eventually corrects it once the real window rolls
 * over. Mock Exam has its own separate cooldown display; this bar never reflects that budget.
 *
 * `available: false` (the AI Gateway's own quota is exhausted, app-wide — see
 * `AiGatewayService.isAiAvailable`) replaces all of that with a fixed state instead: a dark-gray
 * full fill and a plain-language notice, on the same bordered surface, since the container itself
 * still needs to read as a distinct card/pill even while the AI itself can't be reached at all.
 */
export function AiTokensBar({
  remaining,
  limit,
  percentRemaining,
  resetsInSeconds,
  available = true,
  compact = false,
  strip = false,
  className = '',
}: AiTokensBarProps): React.JSX.Element {
  const [remainingMs, setRemainingMs] = useState(() => resetsInSeconds * 1000);

  useEffect(() => {
    setRemainingMs(resetsInSeconds * 1000);
    const id = setInterval(() => setRemainingMs((ms) => Math.max(0, ms - 1000)), 1000);
    return () => clearInterval(id);
  }, [resetsInSeconds]);

  if (!available) {
    if (strip) {
      return (
        <div
          title={UNAVAILABLE_LABEL}
          className={`flex w-full items-center gap-4 rounded-full border border-pb-border-strong bg-pb-surface px-5 py-2.5 ${className}`}
        >
          <span className="shrink-0 text-[12px] font-bold whitespace-nowrap text-pb-ink">
            AI Grading Usage
          </span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-pb-surface-3">
            <div className={`h-full w-full rounded-full ${UNAVAILABLE_FILL_TONE}`} />
          </div>
          <span className="shrink-0 text-[12px] font-semibold whitespace-nowrap text-pb-muted">
            {UNAVAILABLE_LABEL}
          </span>
        </div>
      );
    }

    if (compact) {
      return (
        <div
          title={UNAVAILABLE_LABEL}
          className={`flex items-center gap-2 rounded-full border border-pb-border-strong bg-pb-surface px-3 py-1 ${className}`}
        >
          <div className="relative h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-pb-surface-3">
            <div
              className={`absolute inset-y-0 left-0 w-full rounded-full ${UNAVAILABLE_FILL_TONE}`}
            />
          </div>
          <span className="text-[11px] font-semibold whitespace-nowrap text-pb-muted">
            AI unavailable
          </span>
        </div>
      );
    }

    return (
      <div
        className={`flex min-w-[220px] flex-col gap-1.5 rounded-2xl border border-pb-border-strong bg-pb-surface px-4 py-3 ${className}`}
      >
        <span className="text-[12px] font-bold text-pb-ink">AI Grading Usage</span>
        <div className="h-2 overflow-hidden rounded-full bg-pb-surface-3">
          <div className={`h-full w-full rounded-full ${UNAVAILABLE_FILL_TONE}`} />
        </div>
        <span className="text-[11px] text-pb-muted">{UNAVAILABLE_LABEL}</span>
      </div>
    );
  }

  const full = remaining >= limit;
  const resetLabel = full ? null : `Resets in ${formatReset(remainingMs / 1000)}`;
  const title = `AI Grading Usage — ${remaining}/${limit} left${resetLabel ? ` · ${resetLabel}` : ''}`;

  if (strip) {
    return (
      <div
        title={title}
        className={`flex w-full items-center gap-4 rounded-full border border-pb-border-strong bg-pb-surface px-5 py-2.5 ${className}`}
      >
        <span className="shrink-0 text-[12px] font-bold whitespace-nowrap text-pb-ink">
          AI Grading Usage
        </span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-pb-surface-3">
          <div
            className={`h-full rounded-full ${FILL_TONE} motion-safe:transition-[width] motion-safe:duration-500`}
            style={{ width: `${percentRemaining}%` }}
          />
        </div>
        <span className="shrink-0 text-[12px] font-semibold whitespace-nowrap tabular-nums text-pb-muted">
          {remaining}/{limit} left
        </span>
        {resetLabel ? (
          <span className="hidden shrink-0 text-[11px] whitespace-nowrap text-pb-muted sm:inline">
            {resetLabel}
          </span>
        ) : null}
      </div>
    );
  }

  if (compact) {
    return (
      <div
        title={title}
        className={`flex items-center gap-2 rounded-full border border-pb-border-strong bg-pb-surface px-3 py-1 ${className}`}
      >
        <span className="hidden text-[11px] font-semibold whitespace-nowrap text-pb-muted lg:inline">
          AI Grading Usage
        </span>
        <div className="relative h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-pb-surface-3">
          <div
            className={`absolute inset-y-0 left-0 rounded-full ${FILL_TONE} motion-safe:transition-[width] motion-safe:duration-500`}
            style={{ width: `${percentRemaining}%` }}
          />
        </div>
        <span className="text-[11px] font-bold whitespace-nowrap tabular-nums text-pb-ink">
          {remaining}/{limit}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex min-w-[220px] flex-col gap-1.5 rounded-2xl border border-pb-border-strong bg-pb-surface px-4 py-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] font-bold text-pb-ink">AI Grading Usage</span>
        <span className="text-[12px] font-semibold tabular-nums text-pb-muted">
          {remaining}/{limit} left
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-pb-surface-3">
        <div
          className={`h-full rounded-full ${FILL_TONE} motion-safe:transition-[width] motion-safe:duration-500`}
          style={{ width: `${percentRemaining}%` }}
        />
      </div>
      {resetLabel ? <span className="text-[11px] text-pb-muted">{resetLabel}</span> : null}
    </div>
  );
}
