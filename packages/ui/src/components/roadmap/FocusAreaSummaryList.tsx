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

const STATUS_TEXT_CLASSES: Record<FocusAreaStatus, string> = {
  Weak: 'text-[#c0392b]',
  Developing: 'text-[#b45309]',
  Solid: 'text-[#1f7a3d]',
};

const STATUS_BAR_CLASSES: Record<FocusAreaStatus, string> = {
  Weak: 'bg-[#e7645a]',
  Developing: 'bg-[#e3a53f]',
  Solid: 'bg-[#3fae5e]',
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
    <div className="flex flex-col gap-3 rounded-2xl border border-[#f3f4f6] bg-white p-5">
      <p className="text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase">{heading}</p>

      <div className="flex flex-col gap-3">
        {areas.map((area) => (
          <div key={area.id} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#364153]">{area.label}</span>
              <span className={`font-semibold ${STATUS_TEXT_CLASSES[area.status]}`}>
                {area.status}
              </span>
            </div>
            <div className={`h-1 w-full rounded-full ${STATUS_BAR_CLASSES[area.status]}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
