import type {
  NotificationItem,
  StudentDashboardModuleCompetency,
  StudentDashboardWeeklyDay,
  TopcitModuleCode,
} from '@topsprep/types';
import { useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { NotificationBell } from '../notifications/NotificationBell';
import { useAfterFirstPaint } from '../progress/mastery-style';

interface DashboardCardShellProps {
  children: React.ReactNode;
  className?: string;
}

function DashboardCardShell({
  children,
  className = '',
}: Readonly<DashboardCardShellProps>): React.JSX.Element {
  return (
    <section
      className={`min-w-0 rounded-[22px] border border-pb-border bg-pb-surface p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export interface WelcomeGoalCardProps {
  studentName: string | null;
  daysUntilExam: number | null;
  notificationItems: NotificationItem[];
  onMarkAllRead?: () => void;
  /** See `NotificationBellProps.onItemClick`. */
  onNotificationClick?: (item: NotificationItem) => void;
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
  onNotificationClick,
  notificationsHaveError = false,
  goalLevelLabel,
  goalCurrentPoints,
  goalTargetPoints,
  goalPointsToNextLevel,
}: Readonly<WelcomeGoalCardProps>): React.JSX.Element {
  const progressPercent =
    goalTargetPoints > 0 ? Math.min(100, (goalCurrentPoints / goalTargetPoints) * 100) : 0;

  return (
    <DashboardCardShell className="flex flex-1 flex-col justify-between gap-6 !bg-pb-ink text-pb-surface">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-pb-surface/70">
            Welcome back{studentName ? `, ${studentName}` : ''}
          </p>
          <h1 className="mt-1 text-[22px] font-bold tracking-[-0.02em]">
            Ready for your next session?
          </h1>
        </div>
        <NotificationBell
          items={notificationItems}
          onMarkAllRead={onMarkAllRead}
          onItemClick={onNotificationClick}
          hasError={notificationsHaveError}
          variant="pebble"
        />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-pb-surface/70">Your goal</p>
          <p className="mt-1 text-[16px] font-bold text-pb-green-500">
            {goalLevelLabel ?? 'Set a goal'}
          </p>
          <p className="mt-1 text-[12px] text-pb-surface/70">
            {goalTargetPoints > 0
              ? `${goalPointsToNextLevel} points to your next level`
              : 'Complete your profile to set a target'}
          </p>
        </div>
        <div className="w-full max-w-[220px]">
          <div className="mb-1 flex justify-between text-[11px] text-pb-surface/70">
            <span>{goalCurrentPoints} points</span>
            <span>{goalTargetPoints || '--'}</span>
          </div>
          <div className="h-2 rounded-full bg-pb-surface/15">
            <div
              className="h-2 rounded-full bg-pb-green-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-right text-[11px] text-pb-surface/70">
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
          <p className="text-[11px] font-semibold tracking-[0.3px] text-pb-muted uppercase">
            Today&apos;s Mission
          </p>
          <h2 className="mt-2 text-[18px] font-bold text-pb-ink">
            {moduleLabel ?? 'No mission yet'}
          </h2>
        </div>
        {isPriority ? (
          <span className="rounded-full bg-pb-red-50 px-2 py-1 text-[10px] font-semibold text-pb-red-700">
            Priority
          </span>
        ) : null}
      </div>
      <p className="text-[13px] leading-relaxed text-pb-muted">
        {description ?? 'Your next recommended activity will appear here.'}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-pb-muted">
          {reasonText ?? 'Based on your study history'} · {activityCount} activities ·{' '}
          {estimatedMinutes} min
        </p>
        <button
          type="button"
          onClick={onStartMission}
          className="flex items-center gap-1 text-[12px] font-semibold text-pb-green-700 hover:underline"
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
      <p className="text-[11px] font-semibold tracking-[0.3px] text-pb-muted uppercase">
        Weekly Progress
      </p>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">
            {daysStudied}/{totalDaysInWeek}
          </p>
          <p className="text-[12px] text-pb-muted">days studied</p>
        </div>
        <p className="text-right text-[12px] text-pb-muted">
          {questionsPracticed} questions
          <br />
          {accuracyPercent === null ? 'No accuracy data' : `${accuracyPercent}% accuracy`}
        </p>
      </div>
      <div className="mt-5 flex justify-between gap-2">
        {days.map((day, index) => (
          <div
            key={`${day.label}-${index}`}
            className="flex flex-col items-center gap-1.5 text-[10px] text-pb-muted"
          >
            <span
              className={`size-6 rounded-full border ${day.active ? 'border-pb-green-700 bg-pb-green-500' : 'border-pb-border bg-pb-surface-2'}`}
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
      <p className="text-[11px] font-semibold tracking-[0.3px] text-pb-muted uppercase">
        TOPCIT Countdown
      </p>
      <div className="mt-4 flex gap-3">
        <div>
          <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{days}</p>
          <p className="text-[10px] text-pb-muted">days</p>
        </div>
        <div>
          <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{hours}</p>
          <p className="text-[10px] text-pb-muted">hours</p>
        </div>
        <div>
          <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{minutes}</p>
          <p className="text-[10px] text-pb-muted">minutes</p>
        </div>
      </div>
      {examDateLabel === null && onSetExamDateClick ? (
        <button
          type="button"
          onClick={onSetExamDateClick}
          className="mt-3 text-left text-[12px] text-pb-muted underline decoration-pb-border-strong underline-offset-2 hover:text-pb-ink"
        >
          Choose an exam date
        </button>
      ) : (
        <p className="mt-3 text-[12px] text-pb-muted">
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
          <p className="text-[11px] font-semibold tracking-[0.3px] text-pb-muted uppercase">
            Study Streak
          </p>
          <p className="mt-1 text-[22px] font-bold tracking-[-0.02em] text-pb-ink">
            {currentStreakDays} days
          </p>
        </div>
        <p className="text-right text-[12px] text-pb-muted">
          {activeDaysThisWeek} active
          <br />
          this week
        </p>
      </div>
      <div className="mt-4 grid grid-flow-col grid-rows-7 gap-1">
        {heatmapCells.map((cell) => {
          let colorClass = 'bg-pb-surface-3';
          if (hasData && cell.intensity > 0) {
            colorClass = cell.intensity > 1 ? 'bg-pb-green-700' : 'bg-pb-green-300';
          }
          return <span key={cell.key} className={`size-3 rounded-[3px] ${colorClass}`} />;
        })}
      </div>
    </DashboardCardShell>
  );
}

export interface TopcitProfileCardProps {
  modules: StudentDashboardModuleCompetency[];
  /** Mastery the student's goal asks for — the goal ring and each bar's tick. */
  targetPercent: number;
  focusModuleLabel: string | null;
  strongestModuleLabel: string | null;
  /** Opens a module's detail (e.g. the Knowledge Map focused on that subject). */
  onOpenModule?: (code: TopcitModuleCode) => void;
  /** Opens the full progress view. */
  onViewProgress?: () => void;
}

// Recharts/SVG props need literal color strings, not Tailwind classes — these read the same
// --pb-* tokens everything else uses, so the radar still flips with dark mode.
const PROFILE_CURRENT = 'var(--pb-green-700)';
const PROFILE_BASELINE = 'var(--pb-muted)';
const PROFILE_GOAL = 'var(--pb-green-300)';
const PROFILE_FOCUS = 'var(--pb-red-600)';
const PROFILE_BEST = 'var(--pb-green-700)';

function moduleBarColor(status: StudentDashboardModuleCompetency['status']): string {
  if (status === 'focus') return PROFILE_FOCUS;
  if (status === 'best') return PROFILE_BEST;
  return PROFILE_CURRENT;
}

/** "+15" / "−4" / "±0" against the student's own baseline, or nothing without one. */
function BaselineDelta({
  module,
}: {
  module: StudentDashboardModuleCompetency;
}): React.JSX.Element | null {
  if (module.percent === null || module.baselinePercent === null) return null;
  const delta = module.percent - module.baselinePercent;
  const tone =
    delta > 0
      ? 'bg-pb-green-100 text-pb-green-700'
      : delta < 0
        ? 'bg-pb-red-50 text-pb-red-700'
        : 'bg-pb-surface-3 text-pb-muted';
  return (
    <span
      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${tone}`}
      title="Change since your baseline"
    >
      {delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : '±0'}
    </span>
  );
}

/**
 * @description "Your TOPCIT Profile": the student's mastery per TOPCIT module on a radar (grown in
 * on load), with their baseline outline and goal ring, and a bar per module that fills from zero,
 * ticks the goal, and shows the change since the baseline. Hovering or focusing a module
 * highlights it on the radar; selecting one opens it (`onOpenModule`). Every comparison is
 * against the student's own history and goal — never anyone else's (design rule #1).
 */
export function TopcitProfileCard({
  modules,
  targetPercent,
  focusModuleLabel,
  strongestModuleLabel,
  onOpenModule,
  onViewProgress,
}: Readonly<TopcitProfileCardProps>): React.JSX.Element {
  const ready = useAfterFirstPaint();
  const [activeCode, setActiveCode] = useState<TopcitModuleCode | null>(null);
  const hasMasteryData = modules.some((module) => module.percent !== null);
  const hasBaseline = modules.some((module) => module.baselinePercent !== null);

  const chartData = modules.map((module) => ({
    module: module.code,
    percent: module.percent ?? 0,
    baseline: module.baselinePercent ?? 0,
    goal: targetPercent,
  }));

  return (
    <DashboardCardShell className="min-h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.3px] text-pb-muted uppercase">
            Your TOPCIT Profile
          </p>
          <h2 className="mt-1 text-[18px] font-bold text-pb-ink">Competency overview</h2>
        </div>
        <div className="flex flex-col items-start gap-1 text-left text-[12px] text-pb-muted sm:items-end sm:text-right">
          <p>{focusModuleLabel ? `Focus: ${focusModuleLabel}` : 'Focus area pending'}</p>
          <p>{strongestModuleLabel ? `Strongest: ${strongestModuleLabel}` : 'More data needed'}</p>
          {onViewProgress ? (
            <button
              type="button"
              onClick={onViewProgress}
              className="mt-1 inline-flex items-center gap-1 font-semibold text-pb-green-700 transition-opacity hover:opacity-75"
            >
              View progress
              <ArrowRightIcon className="size-3" />
            </button>
          ) : null}
        </div>
      </div>

      <div
        className={`relative mt-4 h-[220px] w-full transition-opacity duration-300 ${
          hasMasteryData ? '' : 'opacity-60'
        }`}
        role="img"
        aria-label={`TOPCIT competency radar: ${modules.map((module) => `${module.code} ${module.percent ?? 0}%`).join(', ')}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData} outerRadius="68%">
            <PolarGrid stroke="var(--pb-border)" />
            <PolarAngleAxis
              dataKey="module"
              axisLine={false}
              tick={({ x, y, payload, textAnchor }) => {
                const code = String((payload as { value: unknown }).value);
                const active = code === activeCode;
                return (
                  <text
                    x={x}
                    y={y}
                    dy={4}
                    textAnchor={textAnchor}
                    fontSize={active ? 13 : 11}
                    fontWeight={active ? 700 : 500}
                    fill={active ? 'var(--pb-ink)' : 'var(--pb-muted)'}
                    style={{ transition: 'fill 200ms, font-size 200ms' }}
                  >
                    {code}
                  </text>
                );
              }}
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Radar
              dataKey="goal"
              stroke={hasMasteryData ? PROFILE_GOAL : 'transparent'}
              strokeDasharray="4 4"
              strokeWidth={1.5}
              fill="none"
              isAnimationActive={false}
            />
            {hasBaseline ? (
              <Radar
                dataKey="baseline"
                stroke={PROFILE_BASELINE}
                strokeOpacity={0.55}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                fill="none"
                isAnimationActive
                animationDuration={700}
                animationEasing="ease-out"
              />
            ) : null}
            <Radar
              dataKey="percent"
              stroke={hasMasteryData ? PROFILE_CURRENT : 'transparent'}
              strokeWidth={2.5}
              fill={hasMasteryData ? PROFILE_CURRENT : 'transparent'}
              fillOpacity={hasMasteryData ? 0.25 : 0}
              isAnimationActive
              animationBegin={120}
              animationDuration={900}
              animationEasing="ease-out"
              dot={(props: { cx?: number; cy?: number; index?: number }) => {
                const code = modules[props.index ?? 0]?.code;
                const active = code === activeCode;
                return (
                  <circle
                    key={`dot-${code}`}
                    cx={props.cx}
                    cy={props.cy}
                    r={hasMasteryData ? (active ? 6 : 3) : 0}
                    fill={PROFILE_CURRENT}
                    stroke="var(--pb-surface)"
                    strokeWidth={active ? 2 : 0}
                    style={{ transition: 'r 200ms ease-out' }}
                  />
                );
              }}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Below the chart, never over it — over it, the text collides with the axis labels. */}
      {!hasMasteryData ? (
        <p className="mt-3 text-center text-[12px] text-pb-muted">
          Answer a few questions to build your profile.
        </p>
      ) : null}

      {hasMasteryData ? (
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-pb-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-sm" style={{ backgroundColor: PROFILE_CURRENT }} />
            Now
          </span>
          {hasBaseline ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 border-t-2 border-dashed"
                style={{ borderColor: PROFILE_BASELINE }}
              />
              When you started
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t-2 border-dashed" style={{ borderColor: PROFILE_GOAL }} />
            Your goal ({targetPercent}%)
          </span>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-1.5">
        {modules.map((module, index) => {
          const active = module.code === activeCode;
          const content = (
            <>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-[12px]">
                <span className="truncate font-semibold text-pb-ink">
                  {module.code} · {module.label}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <BaselineDelta module={module} />
                  <span className="text-pb-muted tabular-nums">
                    {module.percent === null ? 'No data' : `${module.percent}%`}
                  </span>
                </span>
              </div>
              <div className="relative h-1 rounded-full bg-pb-surface-3">
                <div
                  className="h-1 rounded-full motion-safe:transition-[width] motion-safe:duration-700"
                  style={{
                    width: `${ready ? (module.percent ?? 0) : 0}%`,
                    backgroundColor: moduleBarColor(module.status),
                    transitionTimingFunction: 'cubic-bezier(0.22,1,0.36,1)',
                    transitionDelay: `${150 + index * 80}ms`,
                  }}
                />
                {hasMasteryData ? (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 h-2 w-px bg-pb-ink/40"
                    style={{ left: `${targetPercent}%` }}
                  />
                ) : null}
              </div>
            </>
          );
          const rowClass = `block w-full rounded-xl px-2 py-2 text-left transition-colors duration-200 ${
            active ? 'bg-pb-surface-2' : ''
          }`;
          const highlight = {
            onMouseEnter: () => setActiveCode(module.code),
            onMouseLeave: () => setActiveCode(null),
            onFocus: () => setActiveCode(module.code),
            onBlur: () => setActiveCode(null),
          };
          return onOpenModule ? (
            <button
              key={module.code}
              type="button"
              onClick={() => onOpenModule(module.code)}
              aria-label={`${module.code} ${module.label}: ${
                module.percent === null ? 'no data yet' : `${module.percent}%`
              }. Open in Knowledge Map.`}
              className={`${rowClass} hover:bg-pb-surface-2`}
              {...highlight}
            >
              {content}
            </button>
          ) : (
            <div key={module.code} className={rowClass} {...highlight}>
              {content}
            </div>
          );
        })}
      </div>
    </DashboardCardShell>
  );
}
