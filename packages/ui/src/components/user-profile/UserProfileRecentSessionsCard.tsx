import type { UserProfileRecentSession } from '@topsprep/types';
import { DashboardCard } from '../dashboard/DashboardCard';

export interface UserProfileRecentSessionsCardProps {
  recentSessions: UserProfileRecentSession[];
}

/**
 * @description "Recent Sessions" card: one row per recent study week — a gold activity dot, the
 * week label, and (when that week included a Mock Exam) its score alongside the session count.
 * @param props - The recent weeks to list, most recent first.
 */
export function UserProfileRecentSessionsCard({
  recentSessions,
}: UserProfileRecentSessionsCardProps): React.JSX.Element {
  return (
    <DashboardCard title="Recent Sessions">
      <div className="flex flex-col divide-y divide-pb-divider">
        {recentSessions.map((session) => (
          <div key={session.week} className="flex items-center justify-between gap-3 py-2">
            <span className="flex items-center gap-2">
              <span className="size-1.5 shrink-0 rounded-full bg-pb-green-500" />
              <span className="text-xs text-pb-muted">Week {session.week}</span>
            </span>
            <span className="flex items-center gap-2.5">
              {session.examScore !== null ? (
                <span className="text-xs font-semibold text-pb-green-700">
                  Exam: {session.examScore}
                </span>
              ) : null}
              <span className="text-xs text-pb-muted">{session.sessionCount} sessions</span>
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}
