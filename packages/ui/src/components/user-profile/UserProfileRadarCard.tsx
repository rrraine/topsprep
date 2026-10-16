'use client';

import type { UserProfileDomainScore } from '@topsprep/types';
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from 'recharts';
import { DashboardCard } from '../dashboard/DashboardCard';

export interface UserProfileRadarCardProps {
  domainScores: UserProfileDomainScore[];
}

/**
 * @description "Study Profile Radar" card: a competency-domain radar chart over a per-domain
 * mastery bar list, mirroring the Student PWA's own Study Profile Radar but from the Admin side —
 * self-referential to this one student, never compared against other students.
 * @param props - The student's per-domain mastery scores (0-100), shared by the chart and bars.
 */
export function UserProfileRadarCard({
  domainScores,
}: UserProfileRadarCardProps): React.JSX.Element {
  return (
    <DashboardCard title="Study Profile Radar" subtitle="Competency coverage by domain">
      <ResponsiveContainer width="100%" height={200}>
        <RadarChart data={domainScores} outerRadius="70%">
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis dataKey="domain" tick={{ fill: '#6a7282', fontSize: 11 }} />
          <Radar
            dataKey="score"
            stroke="#f5b731"
            strokeWidth={2}
            fill="#f5b731"
            fillOpacity={0.35}
            animationDuration={900}
            animationEasing="ease-out"
          />
        </RadarChart>
      </ResponsiveContainer>

      <div className="flex flex-col gap-2 pt-4">
        {domainScores.map((domain) => (
          <div key={domain.domain} className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-[11px] text-[#6a7282]">{domain.domain}</span>
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#f3f4f6]">
              <div
                className="h-full rounded-full bg-[#c9940a]"
                style={{ width: `${Math.min(100, Math.max(0, domain.score))}%` }}
              />
            </div>
            <span className="w-6 shrink-0 text-right text-[11px] font-semibold text-[#c9940a]">
              {domain.score}
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
}
