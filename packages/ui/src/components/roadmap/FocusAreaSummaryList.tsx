import { MASTERY_STATUS_STYLE } from '../progress/mastery-style';

export type FocusAreaStatus = 'Weak' | 'Developing' | 'Solid';

export interface FocusAreaSummaryItem {
  id: string;
  label: string;
  status: FocusAreaStatus;
}

export interface FocusAreaSummaryListProps {
  heading?: string;
  areas: FocusAreaSummaryItem[];
}

// Same color language as the Knowledge Map/Study Plan's mastery statuses — Weak maps to
// `priority`, Developing to `developing`, Solid to `strong` (see `mastery-style.ts`).
const STATUS_COLOR_VAR: Record<FocusAreaStatus, string> = {
  Weak: MASTERY_STATUS_STYLE.priority.color,
  Developing: MASTERY_STATUS_STYLE.developing.color,
  Solid: MASTERY_STATUS_STYLE.strong.color,
};

const STATUS_TEXT_VAR: Record<FocusAreaStatus, string> = {
  Weak: MASTERY_STATUS_STYLE.priority.text,
  Developing: MASTERY_STATUS_STYLE.developing.text,
  Solid: MASTERY_STATUS_STYLE.strong.text,
};

/**
 * @description "Focus areas" card on the roadmap results screen: a compact list of TOPCIT domains
 * with a qualitative status label per domain (Weak / Developing / Solid) and a thin colored bar
 * underneath each row echoing that status. Purely presentational — data comes from the parent.
 * @param props - Optional heading and the list of domain/status pairs.
 */
export function FocusAreaSummaryList({
  heading = 'Focus Areas',
  areas,
}: FocusAreaSummaryListProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface p-5">
      <p className="text-xs font-semibold tracking-[0.3px] text-pb-faint uppercase">{heading}</p>

      <div className="flex flex-col gap-3">
        {areas.map((area) => (
          <div key={area.id} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-pb-ink">{area.label}</span>
              <span className="font-semibold" style={{ color: STATUS_TEXT_VAR[area.status] }}>
                {area.status}
              </span>
            </div>
            <div
              className="h-1 w-full rounded-full"
              style={{ backgroundColor: STATUS_COLOR_VAR[area.status] }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
