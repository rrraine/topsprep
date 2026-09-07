import type {
  NotificationItem,
  StudentDashboardModuleCompetency,
  StudentDashboardWeeklyDay,
} from '@topsprep/types';
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from 'recharts';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { NotificationBell } from '../notifications/NotificationBell';

interface DashboardCardShellProps {
  children: React.ReactNode;
  className?: string;
}

function DashboardCardShell({
  children,
  className = '',
}: Readonly<DashboardCardShellProps>): React.JSX.Element {
  return (
    <section className={`min-w-0 rounded-xl border border-[#f3f4f6] bg-white p-5 ${className}`}>
      {children}
    </section>
  );
}

export interface WelcomeGoalCardProps {
  studentName: string | null;
  daysUntilExam: number | null;
  notificationItems: NotificationItem[];
  onMarkAllRead?: () => void;
  /** Set when the notifications fetch itself failed. See `NotificationBellProps.hasError`. */
  notificationsHaveError?: boolean;
  goalLevelLabel: string | null;
  goalCurrentPoints: number;
  goalTargetPoints: number;
  goalPointsToNextLevel: number;
}

export function WelcomeGoalCard({
  studentName,
  daysUntilExam,
  notificationItems,
  onMarkAllRead,
  notificationsHaveError = false,
  goalLevelLabel,
  goalCurrentPoints,
  goalTargetPoints,
  goalPointsToNextLevel,
}: Readonly<WelcomeGoalCardProps>): React.JSX.Element {
  const progressPercent =
    goalTargetPoints > 0 ? Math.min(100, (goalCurrentPoints / goalTargetPoints) * 100) : 0;

  return (
    <DashboardCardShell className="flex flex-1 flex-col justify-between gap-6 !bg-navy text-white">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-[#cbd5e1]">
            Welcome back{studentName ? `, ${studentName}` : ''}
          </p>
          <h1 className="font-heading mt-1 text-2xl font-bold">Ready for your next session?</h1>
        </div>
        <NotificationBell
          items={notificationItems}
          onMarkAllRead={onMarkAllRead}
          hasError={notificationsHaveError}
          variant="inverted"
        />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#cbd5e1]">Your goal</p>
          <p className="mt-1 text-lg font-semibold text-[#f5b731]">
            {goalLevelLabel ?? 'Set a goal'}
          </p>
          <p className="mt-1 text-xs text-[#cbd5e1]">
            {goalTargetPoints > 0
              ? `${goalPointsToNextLevel} points to your next level`
              : 'Complete your profile to set a target'}
          </p>
        </div>
        <div className="w-full max-w-[220px]">
          <div className="mb-1 flex justify-between text-[11px] text-[#cbd5e1]">
            <span>{goalCurrentPoints} points</span>
            <span>{goalTargetPoints || '--'}</span>
          </div>
          <div className="h-2 rounded-full bg-white/15">
            <div
              className="h-2 rounded-full bg-[#f5b731]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-right text-[11px] text-[#cbd5e1]">
            {daysUntilExam === null ? 'Exam date not set' : `${daysUntilExam} days until TOPCIT`}
          </p>
        </div>
      </div>
    </DashboardCardShell>
  );
}

export interface TodaysMissionCardProps {
  moduleLabel: string | null;
  isPriority: boolean;
  description: string | null;
  reasonText: string | null;
  activityCount: number;
  estimatedMinutes: number;
  onStartMission?: () => void;
}

export function TodaysMissionCard({
  moduleLabel,
  isPriority,
  description,
  reasonText,
  activityCount,
  estimatedMinutes,
  onStartMission,
}: Readonly<TodaysMissionCardProps>): React.JSX.Element {
  return (
    <DashboardCardShell className="flex flex-1 flex-col justify-between gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase">
            Today's Mission
          </p>
          <h2 className="font-heading mt-2 text-lg font-bold text-[#101828]">
            {moduleLabel ?? 'No mission yet'}
          </h2>
        </div>
        {isPriority ? (
          <span className="rounded-full bg-[#fff7ed] px-2 py-1 text-[10px] font-semibold text-[#c2410c]">
            Priority
          </span>
        ) : null}
      </div>
      <p className="text-sm leading-relaxed text-[#6a7282]">
        {description ?? 'Your next recommended activity will appear here.'}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#99a1af]">
          {reasonText ?? 'Based on your study history'} · {activityCount} activities ·{' '}
          {estimatedMinutes} min
        </p>
        <button
          type="button"
          onClick={onStartMission}
          className="flex items-center gap-1 text-xs font-semibold text-[#b45309] hover:underline"
        >
          Start mission <ArrowRightIcon className="size-3.5" />
        </button>
      </div>
    </DashboardCardShell>
  );
}

export interface WeeklyProgressCardProps {
  daysStudied: number;
  totalDaysInWeek: number;
  questionsPracticed: number;
  accuracyPercent: number | null;
  days: StudentDashboardWeeklyDay[];
}

export function WeeklyProgressCard({
  daysStudied,
  totalDaysInWeek,
  questionsPracticed,
  accuracyPercent,
  days,
}: Readonly<WeeklyProgressCardProps>): React.JSX.Element {
  return (
    <DashboardCardShell>
      <p className="text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase">
        Weekly Progress
      </p>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="font-heading text-2xl font-bold text-[#101828]">
            {daysStudied}/{totalDaysInWeek}
          </p>
          <p className="text-xs text-[#6a7282]">days studied</p>
        </div>
        <p className="text-right text-xs text-[#6a7282]">
          {questionsPracticed} questions
          <br />
          {accuracyPercent === null ? 'No accuracy data' : `${accuracyPercent}% accuracy`}
        </p>
      </div>
      <div className="mt-5 flex justify-between gap-2">
        {days.map((day, index) => (
          <div
            key={`${day.label}-${index}`}
            className="flex flex-col items-center gap-1.5 text-[10px] text-[#99a1af]"
          >
            <span
              className={`size-6 rounded-full border ${day.active ? 'border-[#f5b731] bg-[#f5b731]' : 'border-[#e5e7eb] bg-[#f9fafb]'}`}
            />
            <span>{day.label}</span>
          </div>
        ))}
      </div>
    </DashboardCardShell>
  );
}

export interface TopcitCountdownCardProps {
  days: number;
  hours: number;
  minutes: number;
  examDateLabel: string | null;
  goalLevelLabel: string | null;
  /** Fires when the student clicks the empty-state prompt — routes into onboarding to set one. */
  onSetExamDateClick?: () => void;
}

export function TopcitCountdownCard({
  days,
  hours,
  minutes,
  examDateLabel,
  goalLevelLabel,
  onSetExamDateClick,
}: Readonly<TopcitCountdownCardProps>): React.JSX.Element {
  return (
    <DashboardCardShell>
      <p className="text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase">
        TOPCIT Countdown
      </p>
      <div className="mt-4 flex gap-3">
        <div>
          <p className="font-heading text-2xl font-bold text-[#101828]">{days}</p>
          <p className="text-[10px] text-[#99a1af]">days</p>
        </div>
        <div>
          <p className="font-heading text-2xl font-bold text-[#101828]">{hours}</p>
          <p className="text-[10px] text-[#99a1af]">hours</p>
        </div>
        <div>
          <p className="font-heading text-2xl font-bold text-[#101828]">{minutes}</p>
          <p className="text-[10px] text-[#99a1af]">minutes</p>
        </div>
      </div>
      {examDateLabel === null && onSetExamDateClick ? (
        <button
          type="button"
          onClick={onSetExamDateClick}
          className="mt-3 text-left text-xs text-[#6a7282] underline decoration-[#d1d5dc] underline-offset-2 hover:text-navy"
        >
          Choose an exam date
        </button>
      ) : (
        <p className="mt-3 text-xs text-[#6a7282]">
          {examDateLabel ?? 'Choose an exam date'}
          {goalLevelLabel ? ` · Goal ${goalLevelLabel}` : ''}
        </p>
      )}
    </DashboardCardShell>
  );
}

export interface StreakHeatmapCardProps {
  currentStreakDays: number;
  activeDaysThisWeek: number;
  heatmap: number[][];
  hasData: boolean;
}

export function StreakHeatmapCard({
  currentStreakDays,
  activeDaysThisWeek,
  heatmap,
  hasData,
}: Readonly<StreakHeatmapCardProps>): React.JSX.Element {
  const heatmapCells = heatmap.flatMap((week, weekNumber) =>
    week.map((intensity, dayNumber) => ({ key: `${weekNumber}-${dayNumber}`, intensity })),
  );

  return (
    <DashboardCardShell>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase">
            Study Streak
          </p>
          <p className="font-heading mt-1 text-2xl font-bold text-[#101828]">
            {currentStreakDays} days
          </p>
        </div>
        <p className="text-right text-xs text-[#6a7282]">
          {activeDaysThisWeek} active
          <br />
          this week
        </p>
      </div>
      <div className="mt-4 grid grid-flow-col grid-rows-7 gap-1">
        {heatmapCells.map((cell) => {
          let colorClass = 'bg-[#f3f4f6]';
          if (hasData && cell.intensity > 0) {
            colorClass = cell.intensity > 1 ? 'bg-[#f5b731]' : 'bg-[#fde68a]';
          }
          return <span key={cell.key} className={`size-3 rounded-[3px] ${colorClass}`} />;
        })}
      </div>
    </DashboardCardShell>
  );
}

export interface TopcitProfileCardProps {
  modules: StudentDashboardModuleCompetency[];
  focusModuleLabel: string | null;
  strongestModuleLabel: string | null;
}

export function TopcitProfileCard({
  modules,
  focusModuleLabel,
  strongestModuleLabel,
}: Readonly<TopcitProfileCardProps>): React.JSX.Element {
  const chartData = modules.map((module) => ({
    module: module.code,
    percent: module.percent ?? 0,
  }));
  const hasMasteryData = modules.some((module) => module.percent !== null);

  return (
    <DashboardCardShell className="min-h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.3px] text-[#99a1af] uppercase">
            Your TOPCIT Profile
          </p>
          <h2 className="font-heading mt-1 text-xl font-bold text-[#101828]">
            Competency overview
          </h2>
        </div>
        <div className="text-right text-xs text-[#6a7282]">
          <p>{focusModuleLabel ? `Focus: ${focusModuleLabel}` : 'Focus area pending'}</p>
          <p>{strongestModuleLabel ? `Strongest: ${strongestModuleLabel}` : 'More data needed'}</p>
        </div>
      </div>
      <div className="mt-4 h-[220px] w-full" aria-label="TOPCIT competency radar chart">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData} outerRadius="68%">
            <PolarGrid stroke="#e5e7eb" />
            <PolarAngleAxis
              dataKey="module"
              tick={{ fill: '#99a1af', fontSize: 11 }}
              axisLine={false}
            />
            <Radar
              dataKey="percent"
              stroke={hasMasteryData ? '#f5b731' : 'transparent'}
              fill={hasMasteryData ? '#f5b731' : 'transparent'}
              fillOpacity={hasMasteryData ? 0.2 : 0}
              isAnimationActive={false}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-8 flex flex-col gap-5">
        {modules.map((module) => {
          const percent = module.percent ?? 0;
          let statusColor = 'bg-[#f5b731]';
          if (module.status === 'focus') statusColor = 'bg-[#ef4444]';
          if (module.status === 'best') statusColor = 'bg-[#16a34a]';
          return (
            <div key={module.code}>
              <div className="mb-1.5 flex justify-between gap-3 text-xs">
                <span className="font-semibold text-[#364153]">
                  {module.code} · {module.label}
                </span>
                <span className="text-[#6a7282]">
                  {module.percent === null ? 'No data' : `${module.percent}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#f3f4f6]">
                <div
                  className={`h-2 rounded-full ${statusColor}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </DashboardCardShell>
  );
}
