import type { UserProfileStats } from '@topsprep/types';

export interface UserProfileStatsRowProps {
  stats: UserProfileStats;
}

/**
 * @description Single User Profile's 7-stat summary row (Pre-Test Score, Current Score, Score
 * Gain, Sessions, Mock Exams, Roadmap completion, Active Weeks). Each stat's value color is fixed
 * per stat (not data-driven) to match the reference design. Wraps to 2/4/7 columns by breakpoint
 * with grid dividers standing in for Figma's per-column right borders, since those don't survive
 * wrapping cleanly.
 * @param props - The 7 stat values to render.
 */
export function UserProfileStatsRow({ stats }: UserProfileStatsRowProps): React.JSX.Element {
  const items: { label: string; value: string; classes: string }[] = [
    { label: 'Pre-Test Score', value: String(stats.preTestScore), classes: 'text-[#f59e0b]' },
    { label: 'Current Score', value: String(stats.currentScore), classes: 'text-[#14532d]' },
    {
      label: 'Score Gain',
      value: `${stats.scoreGain >= 0 ? '+' : ''}${stats.scoreGain}`,
      classes: 'text-[#6366f1]',
    },
    { label: 'Sessions', value: String(stats.sessions), classes: 'text-[#111827]' },
    { label: 'Mock Exams', value: String(stats.mockExams), classes: 'text-[#111827]' },
    { label: 'Roadmap', value: `${stats.roadmapPercent}%`, classes: 'text-[#f5b731]' },
    {
      label: 'Active Weeks',
      value: `${stats.activeWeeks}/${stats.totalWeeks}`,
      classes: 'text-[#111827]',
    },
  ];

  return (
    <div className="grid grid-cols-2 divide-x divide-y divide-[#f3f4f6] rounded-xl border border-[#f3f4f6] bg-white sm:grid-cols-4 sm:divide-y-0 lg:grid-cols-7">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col items-center justify-center px-3 py-4">
          <p className={`font-heading text-xl font-bold ${item.classes}`}>{item.value}</p>
          <p className="pt-1 text-center text-[10px] text-[#99a1af]">{item.label}</p>
        </div>
      ))}
    </div>
  );
}
