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
    <div className="rounded-[22px] border border-pb-border bg-pb-surface px-5 py-5 sm:px-[26px] sm:py-6">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">Roadmap progress</h2>
        <p className="text-xl font-bold text-pb-green-700">{overallPercent}%</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full border border-pb-border bg-pb-surface-3">
        <div
          className="h-full rounded-full bg-pb-green-500"
          style={{ width: `${overallPercent}%` }}
        />
      </div>

      <div className="flex flex-col gap-3 pt-4">
        {roadmapProgress.map((domain) => {
          const percent =
            domain.total > 0 ? Math.round((domain.completed / domain.total) * 100) : 0;
          return (
            <div key={domain.domain}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-pb-muted">{domain.domain}</span>
                <span className="text-[11px] text-pb-muted">
                  {domain.completed}/{domain.total}
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-pb-surface-3">
                <div
                  className="h-full rounded-full bg-pb-green-500"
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
