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
import { BriefcaseIcon } from '../icons/BriefcaseIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { CodeIcon } from '../icons/CodeIcon';
import { DatabaseIcon } from '../icons/DatabaseIcon';
import { FireIcon } from '../icons/FireIcon';
import { HourglassIcon } from '../icons/HourglassIcon';
import { LockIcon } from '../icons/LockIcon';

/** Standards §2.3: below this mastery percent a domain is "Weak" and gets a Focus chip. */
const DEFAULT_WEAK_THRESHOLD_PERCENT = 55;

/** `screenshots/dashboard/weak_areas_light.png` / `study_radar_light.png`: each TOPCIT module
 * gets a fixed 44px icon tile — code → subject glyph. */
function ModuleIcon({ code, className }: { code: TopcitModuleCode; className?: string }) {
  if (code === 'M1') return <CodeIcon className={className} />;
  if (code === 'M2') return <DatabaseIcon className={className} />;
  if (code === 'M3') return <LockIcon className={className} />;
  return <BriefcaseIcon className={className} />;
}

/** "↑3" / "↓4" against the student's own baseline (Standards design rule #1 — never vs. peers). */
function TrendIndicator({
  module,
}: {
  module: StudentDashboardModuleCompetency;
}): React.JSX.Element | null {
  if (module.percent === null || module.baselinePercent === null) return null;
  const delta = module.percent - module.baselinePercent;
  if (delta === 0) return null;
  const up = delta > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[12px] font-semibold tabular-nums ${
        up ? 'text-pb-green-700' : 'text-pb-red-700'
      }`}
      title="Change since your baseline"
    >
      {up ? '↑' : '↓'} {Math.abs(delta)}
    </span>
  );
}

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

/** Monday-first index (0=Mon…6=Sun) for today, matching the `days` array's ordering. */
function mondayFirstTodayIndex(): number {
  return (new Date().getDay() + 6) % 7;
}

/** "Oct 19–25" / "Oct 28 – Nov 3" — the current Monday–Sunday range, spelled out only once
 * unless the week crosses a month boundary. */
function currentWeekRangeLabel(): string {
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayFirstTodayIndex());
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
  const sameMonth = monday.getMonth() === sunday.getMonth();
  return sameMonth
    ? `${monthFmt.format(monday)} ${monday.getDate()}–${sunday.getDate()}`
    : `${monthFmt.format(monday)} ${monday.getDate()} – ${monthFmt.format(sunday)} ${sunday.getDate()}`;
}

/**
 * @description "This week" (`screenshots/dashboard/this_week_light.png`): a date-range subtitle,
 * the days-studied metric, and a 7-day strip of tall pill bars — filled green for a studied day,
 * ink-outlined for today, dashed for days still ahead. Renders inside the shared "Week / Month"
 * `PbFileTabs` panel on the dashboard.
 */
export function WeeklyProgressCard({
  daysStudied,
  totalDaysInWeek,
  questionsPracticed,
  accuracyPercent,
  days,
}: Readonly<WeeklyProgressCardProps>): React.JSX.Element {
  const allDone = totalDaysInWeek > 0 && daysStudied >= totalDaysInWeek;
  const todayIndex = mondayFirstTodayIndex();
  return (
    <div>
      <h2 className="text-[18px] font-bold text-pb-ink">This week</h2>
      <p className="mt-1 text-[12px] text-pb-muted">{currentWeekRangeLabel()}</p>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <p className="text-[30px] leading-none font-bold tracking-[-0.02em] text-pb-ink">
            {daysStudied}
          </p>
          <p className="text-[13px] text-pb-muted">/ {totalDaysInWeek} days studied</p>
          {allDone ? <CheckCircleIcon className="size-[18px] shrink-0 text-pb-green-500" /> : null}
        </div>
        <p className="text-right text-[12px] text-pb-muted">
          {questionsPracticed} questions
          <br />
          {accuracyPercent === null ? 'No accuracy data' : `${accuracyPercent}% accuracy`}
        </p>
      </div>

      <div className="mt-5 flex justify-between gap-2">
        {days.map((day, index) => {
          const isToday = index === todayIndex;
          const isFuture = index > todayIndex;
          return (
            <div key={`${day.label}-${index}`} className="flex flex-col items-center gap-1.5">
              <div
                className={`h-24 w-7 rounded-full ${
                  day.active
                    ? 'bg-pb-green-500'
                    : isToday
                      ? 'border-2 border-pb-ink bg-pb-surface'
                      : isFuture
                        ? 'border border-dashed border-pb-border-strong'
                        : 'bg-pb-surface-3'
                }`}
              />
              <span
                className={`text-[11px] ${isToday ? 'font-bold text-pb-ink' : 'text-pb-muted'}`}
              >
                {isToday ? 'Today' : day.label}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[11px] text-pb-muted">
        Each bar fills as you finish today&apos;s lessons.
      </p>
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

/** Standards §6.15 heatmap scale: "0% surface-3 · 25% green-200 · 50% green-300 · 75% green-500
 * · 100% green-700". The streak endpoint reports a coarser 0–3 intensity, so each level is
 * spread across this 5-step ramp rather than claiming a completion percentage the data doesn't
 * carry. */
const HEATMAP_COLOR_CLASSES = [
  'bg-pb-surface-3',
  'bg-pb-green-200',
  'bg-pb-green-300',
  'bg-pb-green-500',
  'bg-pb-green-700',
] as const;

const HEATMAP_LEGEND_LABELS = ['0%', '', '', '', '100%'] as const;

function heatmapColorClass(intensity: number, hasData: boolean): string {
  if (!hasData || intensity <= 0) return HEATMAP_COLOR_CLASSES[0];
  const index = Math.round((Math.min(intensity, 3) / 3) * (HEATMAP_COLOR_CLASSES.length - 1));
  return HEATMAP_COLOR_CLASSES[index] ?? HEATMAP_COLOR_CLASSES[0];
}

/**
 * @description "This month" (`screenshots/dashboard/this_month_light.png`): the day-streak line
 * with its fire icon, the month label, a weekday-headed calendar heatmap (today's cell gets an
 * ink outline), the 5-step intensity legend, and a "Today, {date}" footer. The backend reports a
 * rolling 7-week window rather than an arbitrary browsable month, so month-to-month paging isn't
 * wired up — the label always reflects the current month. Renders inside the shared "Week /
 * Month" `PbFileTabs` panel on the dashboard.
 */
export function StreakHeatmapCard({
  currentStreakDays,
  heatmap,
  hasData,
}: Readonly<StreakHeatmapCardProps>): React.JSX.Element {
  const todayIndex = mondayFirstTodayIndex();
  const lastWeekIndex = heatmap.length - 1;
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(
    new Date(),
  );
  const todayLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
    new Date(),
  );

  return (
    <div>
      <h2 className="text-[18px] font-bold text-pb-ink">This month</h2>
      <div className="mt-2 flex items-center gap-1.5">
        {currentStreakDays > 0 ? <FireIcon className="size-[18px] shrink-0" /> : null}
        <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{currentStreakDays}</p>
        <p className="text-[12px] text-pb-muted">day streak</p>
      </div>

      <div className="mt-5 flex items-center justify-center">
        <p className="text-[14px] font-bold text-pb-ink">{monthLabel}</p>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5 text-[11px] text-pb-muted">
        {WEEKDAY_HEADERS.map((label, index) => (
          <span key={`${label}-${index}`} className="flex h-4 items-center justify-center">
            {label}
          </span>
        ))}
      </div>
      <div className="mt-1 flex flex-col gap-1.5">
        {heatmap.map((week, weekNumber) => (
          <div key={weekNumber} className="grid grid-cols-7 gap-1.5">
            {week.map((intensity, dayNumber) => {
              const isToday = weekNumber === lastWeekIndex && dayNumber === todayIndex;
              return (
                <span
                  key={`${weekNumber}-${dayNumber}`}
                  className={`aspect-square w-full rounded-[10px] ${heatmapColorClass(intensity, hasData)} ${
                    isToday ? 'ring-2 ring-pb-ink ring-inset' : ''
                  }`}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-pb-muted">Today, {todayLabel}</p>
        <div className="flex items-center gap-1 text-[10px] text-pb-muted">
          {HEATMAP_LEGEND_LABELS[0]}
          {HEATMAP_COLOR_CLASSES.map((colorClass, index) => (
            <span key={index} className={`size-2.5 rounded-[3px] ${colorClass}`} />
          ))}
          {HEATMAP_LEGEND_LABELS[HEATMAP_LEGEND_LABELS.length - 1]}
        </div>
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

  const sorted = [...modules].sort((a, b) => {
    if (a.percent === null) return 1;
    if (b.percent === null) return -1;
    return a.percent - b.percent;
  });

  return (
    <div>
      <h2 className="text-[18px] font-bold text-pb-ink">Your weak areas</h2>
      <p className="mt-1 text-[12px] text-pb-muted">
        Sections you should focus on to improve your performance
      </p>

      {!hasAnyData ? (
        <p className="py-6 text-center text-[12px] text-pb-muted">
          No weak areas yet — practice a few questions to see where to focus.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-1">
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
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-pb-border bg-pb-surface text-pb-ink">
                  <ModuleIcon code={module.code} className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="truncate text-[14px] font-bold text-pb-ink">
                      {module.label}
                    </span>
                    {isWeak ? (
                      <span className="shrink-0 rounded-full bg-pb-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-pb-red-700">
                        Focus
                      </span>
                    ) : null}
                  </div>
                  <div className="relative h-2 rounded-full bg-pb-surface-3">
                    <div
                      className={`h-2 rounded-full ${barColor}`}
                      style={{ width: `${module.percent ?? 0}%` }}
                    />
                    {module.baselinePercent !== null ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 h-3 w-[2px] rounded-full bg-pb-ink"
                        style={{ left: `${module.baselinePercent}%` }}
                      />
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="text-[15px] font-bold text-pb-ink tabular-nums">
                    {module.percent === null ? '—' : `${module.percent}%`}
                  </span>
                  <TrendIndicator module={module} />
                </div>
              </>
            );
            const rowClass =
              'flex w-full items-center gap-3.5 rounded-xl px-2 py-2 text-left transition-colors duration-200';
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
      )}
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
          <h2 className="text-[18px] font-bold text-pb-ink">Study radar</h2>
          <p className="mt-1 text-[12px] text-pb-muted">
            Your profile across the four TOPCIT domains
          </p>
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

      <div className="mt-4 grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_280px]">
        <div>
          <div
            className={`relative h-[240px] w-full transition-opacity duration-300 ${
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
        </div>

        <div className="flex flex-col gap-2.5">
          {modules.map((module) => {
            const active = module.code === activeCode;
            const content = (
              <>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-pb-border bg-pb-surface text-pb-ink">
                  <ModuleIcon code={module.code} className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-pb-muted">{module.code}</p>
                  <p className="truncate text-[13px] font-bold text-pb-ink">{module.label}</p>
                </div>
                <span className="shrink-0 text-[18px] font-bold text-pb-ink tabular-nums">
                  {module.percent === null ? '—' : `${module.percent}%`}
                </span>
              </>
            );
            const rowClass = `flex w-full items-center gap-3 rounded-2xl border border-pb-border bg-pb-surface-2 px-3.5 py-3 text-left transition-colors duration-200 ${
              active ? 'border-pb-ink' : ''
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
                className={`${rowClass} hover:bg-pb-surface-3`}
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

      {hasMasteryData ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-pb-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-3.5 rounded-sm border"
              style={{ backgroundColor: 'var(--pb-green-100)', borderColor: PROFILE_CURRENT }}
            />
            Recent attempt
          </span>
          {hasBaseline ? (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 border-t-2 border-dashed"
                style={{ borderColor: PROFILE_BASELINE }}
              />
              Last attempt
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
