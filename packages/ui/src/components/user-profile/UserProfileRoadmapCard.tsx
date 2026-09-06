import type { UserProfileRoadmapDomain } from '@topsprep/types';

export interface UserProfileRoadmapCardProps {
  roadmapProgress: UserProfileRoadmapDomain[];
}

/**
 * @description "Roadmap Progress" card: overall Study Roadmap completion, then a per-domain
 * breakdown (e.g. "SW Dev: 28/30") each with its own progress bar. Not a `DashboardCard` — the
 * header needs the "84%" figure inline next to the title rather than as a subtitle/action.
 * @param props - Per-domain completed/total item counts; the overall percentage is derived from
 * their sum.
 */
export function UserProfileRoadmapCard({
  roadmapProgress,
}: UserProfileRoadmapCardProps): React.JSX.Element {
  const totalCompleted = roadmapProgress.reduce((sum, domain) => sum + domain.completed, 0);
  const totalItems = roadmapProgress.reduce((sum, domain) => sum + domain.total, 0);
  const overallPercent = totalItems > 0 ? Math.round((totalCompleted / totalItems) * 100) : 0;

  return (
    <div className="rounded-xl border border-[#f3f4f6] bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="font-heading text-sm font-semibold text-[#101828]">Roadmap Progress</p>
        <p className="font-heading text-xl font-bold text-[#f5b731]">{overallPercent}%</p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#f3f4f6]">
        <div className="h-full rounded-full bg-[#f5b731]" style={{ width: `${overallPercent}%` }} />
      </div>

      <div className="flex flex-col gap-3 pt-4">
        {roadmapProgress.map((domain) => {
          const percent =
            domain.total > 0 ? Math.round((domain.completed / domain.total) * 100) : 0;
          return (
            <div key={domain.domain}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#4a5565]">{domain.domain}</span>
                <span className="text-[11px] text-[#99a1af]">
                  {domain.completed}/{domain.total}
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#f3f4f6]">
                <div
                  className="h-full rounded-full bg-[#f5b731]"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
