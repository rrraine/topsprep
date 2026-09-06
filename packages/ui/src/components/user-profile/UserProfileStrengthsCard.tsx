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
    <div className="rounded-xl border border-[#f3f4f6] bg-white p-5">
      <div>
        <p className="text-xs font-semibold text-[#364153]">Strengths</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {strengths.length > 0 ? (
            strengths.map((domain) => (
              <span
                key={domain}
                className="rounded-full bg-[#fef9eb] px-2 py-1 text-[11px] font-medium text-[#c9940a]"
              >
                {domain}
              </span>
            ))
          ) : (
            <span className="text-xs text-[#d1d5dc] italic">None yet</span>
          )}
        </div>
      </div>

      <div className="pt-4">
        <p className="text-xs font-semibold text-[#364153]">Needs Improvement</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {focusAreas.length > 0 ? (
            focusAreas.map((domain) => (
              <span
                key={domain}
                className="rounded-full bg-[#fef2f2] px-2 py-1 text-[11px] font-medium text-[#ef4444]"
              >
                {domain}
              </span>
            ))
          ) : (
            <span className="text-xs text-[#d1d5dc] italic">None yet</span>
          )}
        </div>
      </div>
    </div>
  );
}
