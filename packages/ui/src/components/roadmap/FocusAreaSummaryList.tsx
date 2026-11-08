import { PbButton } from '../pebble/PbButton';

export interface FocusAreaSummaryItem {
  id: string;
  /** Module code shown in the leading badge, e.g. "M1". */
  code: string;
  label: string;
  /** Mastery 0-100 — drives the fill bar's width and color (Standards: `red-300` under 50%,
   * `green-500` otherwise). */
  percent: number;
}

export interface FocusAreaSummaryListProps {
  areas: FocusAreaSummaryItem[];
  /** Shows a "Review pre-assessment" button in the card's header when given. */
  onReviewPreAssessment?: () => void;
}

/**
 * @description "Focus areas" card on the roadmap results screen (`screenshots/07-roadmap.jpg`,
 * SCREEN_SPECS.md §S3): one row per TOPCIT domain — a module-code badge, the domain name, a
 * proportional mastery bar, and the percentage. Purely presentational — data comes from the
 * parent.
 * @param props - The list of domain/mastery pairs.
 */
export function FocusAreaSummaryList({
  areas,
  onReviewPreAssessment,
}: FocusAreaSummaryListProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-pb-border bg-pb-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold text-pb-ink">Focus areas</p>
          <p className="text-[12px] text-pb-muted">Readiness across the four TOPCIT domains.</p>
        </div>
        {onReviewPreAssessment ? (
          <PbButton variant="secondary" size="sm" onClick={onReviewPreAssessment}>
            Review pre-assessment
          </PbButton>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        {areas.map((area) => (
          <div key={area.id} className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-pb-border bg-pb-surface text-[11px] font-bold text-pb-ink">
              {area.code}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-pb-ink">{area.label}</p>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-pb-surface-3">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${area.percent}%`,
                    backgroundColor:
                      area.percent < 50 ? 'var(--pb-red-300)' : 'var(--pb-green-500)',
                  }}
                />
              </div>
            </div>
            <span className="shrink-0 text-[13px] font-bold text-pb-ink tabular-nums">
              {area.percent}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
