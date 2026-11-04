export interface UserProfileStrengthsCardProps {
  strengths: string[];
  focusAreas: string[];
}

/**
 * @description Chip lists of the student's strongest and weakest competency domains, derived
 * from the same mastery scores as `UserProfileRadarCard` (kept as a separate card since Figma
 * renders it below the radar rather than merged into it).
 * @param props - The domain names to render as "Strengths" (gold chips) and "Needs Improvement"
 * (red chips).
 */
export function UserProfileStrengthsCard({
  strengths,
  focusAreas,
}: UserProfileStrengthsCardProps): React.JSX.Element {
  return (
    <div className="rounded-[22px] border border-pb-border bg-pb-surface px-5 py-5 sm:px-[26px] sm:py-6">
      <div>
        <h2 className="text-[15px] font-bold text-pb-ink">Strengths</h2>
        <div className="flex flex-wrap gap-2 pt-2">
          {strengths.length > 0 ? (
            strengths.map((domain) => (
              <span
                key={domain}
                className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700"
              >
                {domain}
              </span>
            ))
          ) : (
            <span className="text-xs text-pb-faint italic">None yet</span>
          )}
        </div>
      </div>

      <div className="pt-4">
        <h2 className="text-[15px] font-bold text-pb-ink">Needs improvement</h2>
        <div className="flex flex-wrap gap-2 pt-2">
          {focusAreas.length > 0 ? (
            focusAreas.map((domain) => (
              <span
                key={domain}
                className="rounded-full bg-pb-red-50 px-2.5 py-1 text-[11px] font-semibold text-pb-red-700"
              >
                {domain}
              </span>
            ))
          ) : (
            <span className="text-xs text-pb-faint italic">None yet</span>
          )}
        </div>
      </div>
    </div>
  );
}
