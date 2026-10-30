import type {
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
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { DatabaseIcon } from '../icons/DatabaseIcon';
import { FireIcon } from '../icons/FireIcon';
import { HourglassIcon } from '../icons/HourglassIcon';
import { useAfterFirstPaint } from '../progress/mastery-style';

/** Standards §2.3: below this mastery percent a domain is "Weak" and gets a Focus chip. */
const DEFAULT_WEAK_THRESHOLD_PERCENT = 55;

export interface UpNextCardProps {
  moduleLabel: string | null;
  description: string | null;
  reasonText: string | null;
  /** Light/dark illustration src, e.g. `/pebble/welcome.svg` / `/pebble/welcome-dark.svg`. */
  illustrationSrc: string;
  onStartSession?: () => void;
  onViewPlan?: () => void;
}

/**
 * @description "Up next" (`screenshots/08-dashboard.jpg`, Standards §6.8's one primary action for
 * this screen): a green card with a database icon + eyebrow, the recommended lesson title, the
 * reason it was picked, an ink "Start session" button, a "View plan" link, and an illustration.
 */
export function UpNextCard({
  moduleLabel,
  description,
  reasonText,
  illustrationSrc,
  onStartSession,
  onViewPlan,
}: Readonly<UpNextCardProps>): React.JSX.Element {
  return (
    <section className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-[22px] border border-pb-green-200 bg-pb-green-50 p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-pb-green-700">
          <DatabaseIcon className="size-4" />
          Up next
        </span>
        <h2 className="text-[20px] font-bold text-pb-ink">{moduleLabel ?? 'No mission yet'}</h2>
        <p className="max-w-[420px] text-[13px] leading-relaxed text-pb-muted">
          {reasonText ?? description ?? 'Your next recommended activity will appear here.'}
        </p>
        <div className="flex items-center gap-5 pt-1">
          <button
            type="button"
            onClick={onStartSession}
            className="flex h-11 items-center justify-center rounded-full bg-pb-ink px-5 text-[13px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover"
          >
            Start session
          </button>
          <button
            type="button"
            onClick={onViewPlan}
            className="text-[13px] font-semibold text-pb-ink underline underline-offset-2 hover:text-pb-green-700"
          >
            View plan
          </button>
        </div>
      </div>

      <img
        src={illustrationSrc}
        alt=""
        className="h-[160px] w-[200px] shrink-0 object-contain self-end sm:self-auto"
      />
    </section>
  );
}

export interface WeeklyProgressCardProps {
  daysStudied: number;
  totalDaysInWeek: number;
  questionsPracticed: number;
  accuracyPercent: number | null;
  days: StudentDashboardWeeklyDay[];
}

/**
 * @description "Your week" (Standards §6.9/§4, SCREEN_SPECS §S4): a 7-day strip of bars that
 * fill as the student studies that day, plus a green check once every day studied so far in the
 * week has been. Renders inside the shared "Week / Month" `PbFileTabs` panel on the dashboard.
 */
export function WeeklyProgressCard({
  daysStudied,
  totalDaysInWeek,
  questionsPracticed,
  accuracyPercent,
  days,
}: Readonly<WeeklyProgressCardProps>): React.JSX.Element {
  const allDone = totalDaysInWeek > 0 && daysStudied >= totalDaysInWeek;
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">
            {daysStudied}/{totalDaysInWeek}
          </p>
          <p className="text-[12px] text-pb-muted">days studied</p>
          {allDone ? <CheckCircleIcon className="size-[18px] shrink-0 text-pb-green-500" /> : null}
        </div>
        <p className="text-right text-[12px] text-pb-muted">
          {questionsPracticed} questions
          <br />
          {accuracyPercent === null ? 'No accuracy data' : `${accuracyPercent}% accuracy`}
        </p>
      </div>
      <p className="mt-1 text-[11px] text-pb-muted">
        Each bar fills as you finish today&apos;s lessons.
      </p>
      <div className="mt-5 flex justify-between gap-2">
        {days.map((day, index) => (
          <div
            key={`${day.label}-${index}`}
            className="flex flex-col items-center gap-1.5 text-[10px] text-pb-muted"
          >
            <div className="flex h-10 w-2.5 flex-col justify-end overflow-hidden rounded-full bg-pb-surface-3">
              <div
                className={`w-full rounded-full transition-[height] duration-300 ${
                  day.active ? 'h-full bg-pb-green-500' : 'h-0'
                }`}
              />
            </div>
            <span>{day.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface TopcitCountdownCardProps {
  days: number;
  examDateLabel: string | null;
  /** Fires when the student clicks the empty-state prompt — routes into onboarding to set one. */
  onSetExamDateClick?: () => void;
}

/**
 * @description "TOPCIT countdown" (`screenshots/08-dashboard.jpg`): a green card with the exam
 * date, a large day count (`metric` type scale, 48px/700), "days to go", and an hourglass. Only
 * the day count is shown — the design drops hours/minutes shown by the old 3-counter layout.
 */
export function TopcitCountdownCard({
  days,
  examDateLabel,
  onSetExamDateClick,
}: Readonly<TopcitCountdownCardProps>): React.JSX.Element {
  return (
    <section className="flex w-full max-w-[400px] items-center justify-between gap-3 rounded-[22px] border border-pb-green-200 bg-pb-green-50 p-5">
      <div>
        <p className="text-[12px] font-semibold text-pb-green-700">TOPCIT countdown</p>
        {examDateLabel === null && onSetExamDateClick ? (
          <button
            type="button"
            onClick={onSetExamDateClick}
            className="mt-1 text-left text-[13px] font-bold text-pb-ink underline decoration-pb-border-strong underline-offset-2"
          >
            Choose an exam date
          </button>
        ) : (
          <p className="mt-1 text-[13px] font-bold text-pb-ink">
            {examDateLabel ?? 'Choose an exam date'}
          </p>
        )}
        <p className="mt-2 text-[48px] leading-none font-bold tracking-[-0.02em] text-pb-ink">
          {days}
        </p>
        <p className="mt-1 text-[12px] text-pb-muted">days to go</p>
      </div>
      <HourglassIcon className="h-16 w-12 shrink-0 text-pb-ink" />
    </section>
  );
}

export interface StreakHeatmapCardProps {
  currentStreakDays: number;
  activeDaysThisWeek: number;
  heatmap: number[][];
  hasData: boolean;
}

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

/** Standards §6.15 heatmap legend, approximated to the 4 intensity levels the streak endpoint
 * actually reports (0–3) rather than claiming a precise completion percentage the data doesn't
 * carry. */
const HEATMAP_LEGEND: ReadonlyArray<{ label: string; colorClass: string }> = [
  { label: 'None', colorClass: 'bg-pb-surface-3' },
  { label: 'Some', colorClass: 'bg-pb-green-300' },
  { label: 'Full', colorClass: 'bg-pb-green-700' },
];

/**
 * @description "Month" view of the "Week / Month" card (Standards §6.15, SCREEN_SPECS §S4): the
 * streak count with its fire icon (shown only once the streak is active), a weekday-headed month
 * heatmap, and a legend. Renders inside the shared `PbFileTabs` panel on the dashboard.
 */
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
    <div>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.3px] text-pb-muted uppercase">
            Study Streak
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            {currentStreakDays > 0 ? <FireIcon className="size-[18px] shrink-0" /> : null}
            <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">
              {currentStreakDays} days
            </p>
          </div>
        </div>
        <p className="text-right text-[12px] text-pb-muted">
          {activeDaysThisWeek} active
          <br />
          this week
        </p>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-[9px] text-pb-faint">
        {WEEKDAY_HEADERS.map((label, index) => (
          <span key={`${label}-${index}`} className="flex h-3 items-center justify-center">
            {label}
          </span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {heatmapCells.map((cell) => {
          let colorClass = 'bg-pb-surface-3';
          if (hasData && cell.intensity > 0) {
            colorClass = cell.intensity > 1 ? 'bg-pb-green-700' : 'bg-pb-green-300';
          }
          return <span key={cell.key} className={`size-3 rounded-[3px] ${colorClass}`} />;
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-pb-muted">
        {HEATMAP_LEGEND.map((entry) => (
          <span key={entry.label} className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[3px] ${entry.colorClass}`} />
            {entry.label}
          </span>
        ))}
      </div>
    </div>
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

export interface WeakAreasCardProps {
  modules: StudentDashboardModuleCompetency[];
  /** Standards §2.3 `weakThreshold` — below this percent a domain gets the "Focus" chip. */
  weakThresholdPercent?: number;
  onOpenModule?: (code: TopcitModuleCode) => void;
}

/**
 * @description "Weak areas" (SCREEN_SPECS §S4, Standards §2.3): the student's own TOPCIT modules
 * sorted weakest-first, each with a mastery bar, the change since their baseline, and a "Focus"
 * chip below the weak threshold. Pairs with `TopcitProfileCard` (the "Study radar" tab) under one
 * `PbFileTabs` card. Modules without data yet sort to the bottom — "weakest" isn't knowable
 * without an attempt. Never compares against anyone else's data (design rule #1).
 */
export function WeakAreasCard({
  modules,
  weakThresholdPercent = DEFAULT_WEAK_THRESHOLD_PERCENT,
  onOpenModule,
}: Readonly<WeakAreasCardProps>): React.JSX.Element {
  const hasAnyData = modules.some((module) => module.percent !== null);
  if (!hasAnyData) {
    return (
      <p className="py-6 text-center text-[12px] text-pb-muted">
        No weak areas yet — practice a few questions to see where to focus.
      </p>
    );
  }

  const sorted = [...modules].sort((a, b) => {
    if (a.percent === null) return 1;
    if (b.percent === null) return -1;
    return a.percent - b.percent;
  });

  return (
    <div className="flex flex-col gap-1.5">
      {sorted.map((module) => {
        const isWeak = module.percent !== null && module.percent < weakThresholdPercent;
        const barColor =
          module.percent === null
            ? 'bg-pb-border-strong'
            : isWeak
              ? 'bg-pb-red-300'
              : moduleBarColor(module.status);
        const content = (
          <>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-[12px]">
              <span className="truncate font-semibold text-pb-ink">
                {module.code} · {module.label}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {isWeak ? (
                  <span className="rounded-full bg-pb-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-pb-red-700">
                    Focus
                  </span>
                ) : null}
                <BaselineDelta module={module} />
                <span className="text-pb-muted tabular-nums">
                  {module.percent === null ? 'No data' : `${module.percent}%`}
                </span>
              </span>
            </div>
            <div className="h-1 rounded-full bg-pb-surface-3">
              <div
                className={`h-1 rounded-full ${barColor}`}
                style={{ width: `${module.percent ?? 0}%` }}
              />
            </div>
          </>
        );
        const rowClass =
          'block w-full rounded-xl px-2 py-2 text-left transition-colors duration-200';
        return onOpenModule ? (
          <button
            key={module.code}
            type="button"
            onClick={() => onOpenModule(module.code)}
            aria-label={`${module.code} ${module.label}: ${
              module.percent === null ? 'no data yet' : `${module.percent}%`
            }${isWeak ? ', needs focus' : ''}. Open in Knowledge Map.`}
            className={`${rowClass} hover:bg-pb-surface-2`}
          >
            {content}
          </button>
        ) : (
          <div key={module.code} className={rowClass}>
            {content}
          </div>
        );
      })}
    </div>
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
    <div>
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
    </div>
  );
}
