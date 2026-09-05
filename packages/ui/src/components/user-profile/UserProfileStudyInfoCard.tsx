import type { UserProfileStudyInfo } from '@topsprep/types';
import { DashboardCard } from '../dashboard/DashboardCard';

export interface UserProfileStudyInfoCardProps {
  studyInfo: UserProfileStudyInfo;
}

/**
 * @description "Study Information" card: a label/value row per fact (Assessment Status, Overall
 * Readiness, Score Gain, Active Study Weeks, Study Streak, Total Sessions).
 * @param props - The pre-formatted label/value pairs to render, in display order.
 */
export function UserProfileStudyInfoCard({
  studyInfo,
}: UserProfileStudyInfoCardProps): React.JSX.Element {
  const rows: { label: string; value: string; tone: 'green' | 'default' }[] = [
    { label: 'Assessment Status', value: studyInfo.assessmentStatus, tone: 'green' },
    { label: 'Overall Readiness', value: studyInfo.overallReadinessLabel, tone: 'green' },
    { label: 'Score Gain (Pre → Now)', value: studyInfo.scoreGainLabel, tone: 'default' },
    { label: 'Active Study Weeks', value: studyInfo.activeWeeksLabel, tone: 'default' },
    { label: 'Study Streak', value: studyInfo.studyStreakLabel, tone: 'default' },
    { label: 'Total Sessions', value: studyInfo.totalSessionsLabel, tone: 'default' },
  ];

  return (
    <DashboardCard title="Study Information">
      <div className="flex flex-col divide-y divide-[#f9fafb]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-xs text-[#99a1af]">{row.label}</span>
            <span
              className={`text-right text-xs font-semibold ${
                row.tone === 'green' ? 'text-[#14532d]' : 'text-[#364153]'
              }`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}
