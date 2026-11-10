import {
  MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE,
  type MockExamBenchmarkGroup,
  type MockExamBenchmarkScope,
  type StudentDashboardMission,
  type StudentDashboardModuleCompetency,
  type StudentDashboardWeeklyDay,
  type TopcitModuleCode,
} from '@topsprep/types';
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceDot,
  ResponsiveContainer,
  XAxis,
} from 'recharts';
import { CheckIcon } from '../icons/CheckIcon';
import { DiagnosticIcon } from '../icons/DiagnosticIcon';
import { DomainBusinessIcon } from '../icons/DomainBusinessIcon';
import { DomainDataIcon } from '../icons/DomainDataIcon';
import { DomainSecurityIcon } from '../icons/DomainSecurityIcon';
import { DomainSoftwareIcon } from '../icons/DomainSoftwareIcon';
import { TopicIcon } from '../icons/topic/TopicIcon';
import { useAfterFirstPaint } from '../progress/mastery-style';
import { PbHourglass } from '../pebble/PbHourglass';
import { PbMasteryRing } from '../pebble/PbMastery';
import { PbSegmented } from '../pebble/PbSegmented';

/** How long each "Up next" carousel slide stays up before auto-advancing to the next one. */
const UP_NEXT_AUTO_ADVANCE_MS = 5000;

export interface UpNextCardProps {
  /** Up to 3 roadmap topics, in display order. Empty renders a single "No mission yet" slide. */
  slides: StudentDashboardMission[];
  /** Light/dark illustration src, e.g. `/pebble/welcome.svg` / `/pebble/welcome-dark.svg`. */
  illustrationSrc: string;
  onStartSession?: (slide: StudentDashboardMission) => void;
  onViewPlan?: () => void;
  /** Prepends a carousel slide — ahead of the roadmap topics — prompting the student to take the
   *  Diagnostic Assessment. Pass `true` only while the student hasn't submitted one yet
   *  (`!StudentDashboardOverview.hasTakenPreAssessment`); omit/`false` once they have. */
  showDiagnosticCta?: boolean;
  onStartDiagnostic?: () => void;
  /** Prepends a leading carousel slide prompting the student to set up their study plan. Pass
   *  `true` only while the plan is still on its defaults (`!StudentDashboardOverview.studyPlanConfigured`). */
  needsPlanSetup?: boolean;
  onSetUpPlan?: () => void;
  /** Swaps the "No mission yet" empty slide for an exam-specific one when there's nothing to
   *  recommend because the goal's exam date has already gone by (`StudentDashboardOverview.
   *  countdown.examHasPassed`), rather than just "caught up for now". */
  examHasPassed?: boolean;
}

const EMPTY_UP_NEXT_SLIDE: StudentDashboardMission = {
  topicId: null,
  domainCode: null,
  moduleLabel: null,
  isPriority: false,
  description: null,
  reasonText: null,
  competencyPercent: null,
  activityCount: 0,
  estimatedMinutes: 0,
};

const EXAM_PASSED_UP_NEXT_SLIDE: StudentDashboardMission = {
  ...EMPTY_UP_NEXT_SLIDE,
  description: 'Your exam date has passed',
  reasonText: 'Set a new TOPCIT exam date in your study plan to get a fresh recommendation.',
};

/** One slide of the "Up next" carousel: either a roadmap topic, or the leading Diagnostic
 *  Assessment CTA — kept as a tagged union so the carousel's nav/dots/auto-advance can treat both
 *  the same way while their content renders differently. */
type UpNextSlide =
  | { kind: 'mission'; mission: StudentDashboardMission }
  | { kind: 'diagnostic-cta' }
  | { kind: 'plan-setup' };

/**
 * @description "Up next" (`screenshots/08-dashboard.jpg`, Standards §6.8's one primary action for
 * this screen): a green card with the database/plan icon (prototype's `icons.data`) + ink
 * eyebrow, the recommended lesson title, the reason it was picked (plus its current mastery %),
 * a green "Practice now" button with its activity-count/length estimate, a "View plan" link, and
 * an illustration. A carousel of up to 3 roadmap-suggested topics, plus — while
 * `showDiagnosticCta` is `true` — a leading slide, ahead of them, prompting the student to take
 * the Diagnostic Assessment: it loops to the next slide every 5s, with a step indicator and
 * rewind/forward edge buttons whenever there's more than one slide total. Sits side by side with
 * `TopcitCountdownCard` in a row that only wraps on narrow screens — the caller controls that
 * layout, this card just fills it.
 */
export function UpNextCard({
  slides,
  illustrationSrc,
  needsPlanSetup = false,
  onSetUpPlan,
  onStartSession,
  onViewPlan,
  showDiagnosticCta = false,
  onStartDiagnostic,
  examHasPassed = false,
}: Readonly<UpNextCardProps>): React.JSX.Element {
  const emptySlide = examHasPassed ? EXAM_PASSED_UP_NEXT_SLIDE : EMPTY_UP_NEXT_SLIDE;
  const missionSlides: UpNextSlide[] = (slides.length > 0 ? slides.slice(0, 3) : [emptySlide]).map(
    (mission) => ({ kind: 'mission', mission }),
  );
  // Plan setup leads (first-time students), then the Diagnostic CTA, then the roadmap topics.
  const displaySlides: UpNextSlide[] = [
    ...(needsPlanSetup ? [{ kind: 'plan-setup' } as const] : []),
    ...(showDiagnosticCta ? [{ kind: 'diagnostic-cta' } as const] : []),
    ...missionSlides,
  ];
  const [activeIndex, setActiveIndex] = useState(0);
  const hasMultipleSlides = displaySlides.length > 1;
  // Clamp rather than reset to 0 so a slide removed from under the student (e.g. `slides` shrinks
  // after a refetch) doesn't jump the carousel back to the start.
  const safeIndex = Math.min(activeIndex, displaySlides.length - 1);
  const slide: UpNextSlide = displaySlides[safeIndex] ??
    missionSlides[0] ?? { kind: 'mission', mission: EMPTY_UP_NEXT_SLIDE };

  useEffect(() => {
    if (!hasMultipleSlides) return;
    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % displaySlides.length);
    }, UP_NEXT_AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
    // Restarts the 5s timer on every manual nav/step click too (`safeIndex` dependency), so a
    // student who's actively browsing isn't fighting the auto-advance.
  }, [hasMultipleSlides, displaySlides.length, safeIndex]);

  function goTo(index: number): void {
    setActiveIndex(((index % displaySlides.length) + displaySlides.length) % displaySlides.length);
  }

  return (
    // 194px by default, as before. `min-h` rather than a fixed height: when the column gets
    // narrow, "View plan" wraps under the button and the card grows taller instead of squeezing —
    // the 24px padding stays the same at every width. The countdown card beside it stretches to
    // the same height (the dashboard row is `items-stretch`), so their tops and bottoms align.
    <section
      className={`relative grid min-h-[194px] min-w-0 flex-[2_1_420px] grid-cols-1 gap-4 overflow-hidden rounded-[22px] border border-pb-ink bg-pb-green-50 pt-6 sm:grid-cols-[minmax(0,1fr)_180px] lg:grid-cols-[minmax(0,1fr)_220px] ${
        hasMultipleSlides ? 'px-14 pb-9' : 'px-6 pb-6'
      }`}
    >
      {/* With nav arrows, the card's horizontal padding grows (`px-14` vs. the usual `px-6`) and
       * the bottom padding grows too (`pb-9` vs. `pb-6`), so the text and illustration never sit
       * under the rewind/forward buttons or the step indicator. */}
      {slide.kind === 'plan-setup' ? (
        <div className="flex min-w-0 flex-col justify-center gap-2">
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-pb-ink">
            <DomainDataIcon className="size-5" />
            Up next
            <span className="text-[11px] font-semibold text-pb-muted">: Study plan</span>
          </span>
          <h2 className="line-clamp-2 text-[22px] leading-[1.2] font-extrabold tracking-[-0.01em] text-pb-ink">
            Set up your study plan
          </h2>
          <p className="line-clamp-1 max-w-[420px] truncate text-[12px] leading-[1.5] text-pb-muted">
            Choose your study days and session length
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
            <button
              type="button"
              onClick={onSetUpPlan}
              className="flex h-10 shrink-0 items-center justify-center rounded-full bg-pb-green-700 px-5 text-[13px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:bg-pb-green-800"
            >
              Set up plan
            </button>
          </div>
        </div>
      ) : slide.kind === 'diagnostic-cta' ? (
        <div className="flex min-w-0 flex-col justify-center gap-2">
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-pb-ink">
            <DiagnosticIcon className="size-5" />
            Up next
            <span className="text-[11px] font-semibold text-pb-muted">: Diagnostic Assessment</span>
          </span>
          <h2 className="line-clamp-2 text-[22px] leading-[1.2] font-extrabold tracking-[-0.01em] text-pb-ink">
            Take your Diagnostic Assessment
          </h2>
          <p className="line-clamp-1 max-w-[420px] truncate text-[12px] leading-[1.5] text-pb-muted">
            A quick check across all four TOPCIT domains
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
            <button
              type="button"
              onClick={onStartDiagnostic}
              className="flex h-10 shrink-0 items-center justify-center rounded-full bg-pb-green-700 px-5 text-[13px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:bg-pb-green-800"
            >
              Start assessment
            </button>
            <span className="text-[11px] font-medium whitespace-nowrap text-pb-muted">
              ~20 questions
            </span>
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col justify-center gap-2">
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-pb-ink">
            <DomainDataIcon className="size-5" />
            Up next
            {slide.mission.moduleLabel ? (
              <span className="text-[11px] font-semibold text-pb-muted">
                : {slide.mission.moduleLabel}
              </span>
            ) : null}
          </span>
          <h2 className="line-clamp-2 text-[22px] leading-[1.2] font-extrabold tracking-[-0.01em] text-pb-ink">
            {slide.mission.description ?? 'No mission yet'}
          </h2>
          <p className="line-clamp-1 max-w-[420px] truncate text-[12px] leading-[1.5] text-pb-muted">
            {slide.mission.reasonText ?? 'Your next recommended activity will appear here.'}
          </p>
          {/* The labels never break; when both don't fit on one line, "View plan" moves below.
           * "View plan" carries the button's own 20px side padding (instead of a 20px gap): side
           * by side the spacing is unchanged, and wrapped below its text lines up with "Practice
           * now"'s rather than sitting flush against the card's left edge. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
            <button
              type="button"
              onClick={() => onStartSession?.(slide.mission)}
              className="flex h-10 shrink-0 items-center justify-center rounded-full bg-pb-green-700 px-5 text-[13px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:bg-pb-green-800"
            >
              Practice now
            </button>
            <button
              type="button"
              onClick={onViewPlan}
              className="flex h-10 shrink-0 items-center px-5 text-[13px] font-semibold whitespace-nowrap text-pb-ink underline underline-offset-2 hover:text-pb-green-700"
            >
              View plan
            </button>
            {slide.mission.activityCount > 0 ? (
              <span className="flex items-center gap-3 text-[11px] font-medium whitespace-nowrap text-pb-muted">
                <span>
                  ~{slide.mission.activityCount} question
                  {slide.mission.activityCount === 1 ? '' : 's'} · {slide.mission.estimatedMinutes}{' '}
                  min
                </span>
                {slide.mission.competencyPercent !== null ? (
                  <PbMasteryRing pct={slide.mission.competencyPercent} />
                ) : null}
              </span>
            ) : null}
          </div>
        </div>
      )}

      {/* Bleeds past the card's own padding entirely (prototype: `margin:-24px -24px -24px 0`) so
       * it reads larger than its column; the card's own `overflow-hidden` clips it back to the
       * rounded corners. The image is absolutely positioned inside this box, so it never sets the
       * card's height. The box has a fixed 194px height (the card's default height) and does NOT
       * stretch with the text: slides with longer text make the card taller, and a stretching box
       * would resize the illustration every time the carousel changes slide. Its column has a fixed width (180px, 220px from `lg`) because the box has no
       * content width of its own — a content-sized column would collapse to nothing. Hidden on
       * phones, where the card is a single text column. */}
      <div
        className={`relative -mt-6 ml-0 hidden h-[194px] self-start sm:block ${
          hasMultipleSlides ? '-mr-14' : '-mr-6'
        }`}
      >
        <img
          src={
            slide.kind === 'plan-setup'
              ? '/pebble/welcome_study.svg'
              : slide.kind === 'diagnostic-cta'
                ? '/pebble/Exams-bro.svg'
                : safeIndex === 1
                  ? '/pebble/Research paper-bro.svg'
                  : safeIndex === 2
                    ? '/pebble/Exams-bro.svg'
                    : illustrationSrc
          }
          alt=""
          className="absolute inset-0 size-full -translate-x-15 -translate-y--5 scale-[1.60] object-contain"
        />
      </div>

      {hasMultipleSlides ? (
        <>
          <div
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5"
            role="tablist"
            aria-label="Up next topics"
          >
            {displaySlides.map((_, index) => (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === safeIndex}
                aria-label={`Topic ${index + 1} of ${displaySlides.length}`}
                onClick={() => goTo(index)}
                className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                  index === safeIndex ? 'w-6 bg-black' : 'w-1.5 bg-black'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => goTo(safeIndex - 1)}
            aria-label="Previous topic"
            title="Previous topic"
            className="absolute top-1/2 left-3 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-pb-border-strong bg-pb-surface/80 text-black shadow-sm transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface"
          >
            <svg viewBox="0 0 24 24" className="size-3.5">
              <path
                d="M15 5l-7 7 7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => goTo(safeIndex + 1)}
            aria-label="Next topic"
            title="Next topic"
            className="absolute top-1/2 right-3 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-pb-border-strong bg-pb-surface/80 text-black shadow-sm transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface"
          >
            <svg viewBox="0 0 24 24" className="size-3.5">
              <path
                d="M9 5l7 7-7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </>
      ) : null}
    </section>
  );
}

export interface WeekPanelProps {
  daysStudied: number;
  totalDaysInWeek: number;
  questionsPracticed: number;
  accuracyPercent: number | null;
  days: StudentDashboardWeeklyDay[];
  todayLessonsDone: number;
  todayLessonsPlanned: number;
}

const WEEK_RANGE_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

/** This Monday–Sunday's date range (e.g. "Oct 19–25"), from the viewer's own local clock — never
 *  fetched or hardcoded, so it's always the real "this week" whenever the card renders. */
function thisWeekRangeLabel(now: Date): string {
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const sameMonth = monday.getMonth() === sunday.getMonth();
  return sameMonth
    ? `${WEEK_RANGE_FORMATTER.format(monday)}–${sunday.getDate()}`
    : `${WEEK_RANGE_FORMATTER.format(monday)} – ${WEEK_RANGE_FORMATTER.format(sunday)}`;
}

/**
 * @description "Week" tab content of the Your week / Month / Goal card (SCREEN_SPECS S4, v4.1
 * prototype `hvWeekBody`): this week's date range, "N / M lessons done today" (with a green check
 * once the queue is clear), a questions-practiced/accuracy line for the week so far, and a 7-day
 * bar strip that fills for days the student studied at all — the real per-day signal is a yes/no
 * (`StudentDashboardWeeklyDay.active`), so bars render full or empty rather than a fabricated
 * partial height. Content only — no card shell, since the caller renders it inside the shared
 * file-tab panel (Standards §6.9).
 */
export function WeekPanel({
  days,
  todayLessonsDone,
  todayLessonsPlanned,
}: Readonly<WeekPanelProps>): React.JSX.Element {
  const allDone = todayLessonsPlanned > 0 && todayLessonsDone >= todayLessonsPlanned;
  // Monday-first index, matching `days`' own convention (`StudentDashboardStreak.heatmap`).
  const todayIndex = (new Date().getDay() + 6) % 7;
  return (
    <div>
      <p className="text-[12px] text-pb-muted">{thisWeekRangeLabel(new Date())}</p>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className="text-[34px] leading-none font-bold tracking-[-0.02em] text-pb-ink">
          {todayLessonsDone}
        </span>
        <span className="text-[12px] text-pb-muted">
          / {todayLessonsPlanned} lessons done today
        </span>
        {allDone ? (
          <span
            role="img"
            aria-label="All lessons done today"
            className="ml-1 flex size-[22px] shrink-0 items-center justify-center rounded-full bg-pb-green-500"
          >
            <CheckIcon className="size-3 text-pb-surface" />
          </span>
        ) : null}
      </div>
      <div className="mt-5 grid grid-cols-7 items-end gap-1.5">
        {days.map((day, index) => (
          <div key={`${day.label}-${index}`} className="flex flex-col items-center gap-1.5">
            <div
              className={`h-[72px] w-full max-w-[22px] overflow-hidden rounded-lg bg-pb-surface-3 ${index === todayIndex ? 'border-[1.5px] border-pb-ink' : ''}`}
            >
              <div
                className={`w-full motion-safe:transition-[height] motion-safe:duration-500 ${day.active ? 'h-full bg-pb-green-500' : 'h-0'}`}
              />
            </div>
            <span
              className={`text-[10px] whitespace-nowrap ${index === todayIndex ? 'font-extrabold text-pb-ink' : 'font-medium text-pb-muted'}`}
            >
              {index === todayIndex ? 'Today' : day.label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3.5 text-[11px] text-pb-muted">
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
 * date, a large day count (`metric` type scale, 48px/700), "days to go", and an animated
 * hourglass. Only the day count is shown — the design drops hours/minutes shown by the old
 * 3-counter layout. Smaller and narrower than `UpNextCard`, which it sits beside in a row that
 * only wraps on narrow screens — the caller controls that layout.
 */
export function TopcitCountdownCard({
  days,
  examDateLabel,
  onSetExamDateClick,
}: Readonly<TopcitCountdownCardProps>): React.JSX.Element {
  return (
    // The card stretches to Up next's height (their tops and bottoms always align), but its content
    // keeps the original 194px card's inner height (146px) and stays vertically centered.
    <section className="flex min-h-[194px] flex-[0_1_260px] min-w-[220px] items-center rounded-[22px] border border-pb-ink bg-pb-green-50 p-6">
      <div className="flex h-[146px] w-full items-stretch justify-between gap-2.5">
        <div className="flex flex-col">
          <p className="text-[12px] font-medium text-pb-green-700">TOPCIT countdown</p>
          {examDateLabel === null && onSetExamDateClick ? (
            <button
              type="button"
              onClick={onSetExamDateClick}
              className="mt-1.5 text-left text-[15px] font-bold text-pb-ink underline decoration-pb-border-strong underline-offset-2"
            >
              Choose an exam date
            </button>
          ) : (
            <p className="mt-1.5 text-[15px] font-bold text-pb-ink">
              {examDateLabel ?? 'Choose an exam date'}
            </p>
          )}
          <p className="mt-3 text-[48px] leading-[0.95] font-bold tracking-[-0.02em] text-pb-ink">
            {days}
          </p>
          <p className="mt-1 text-[12px] font-semibold text-pb-ink">days to go</p>
        </div>
        {/* Spans the card's full height — from the exam date line down to "days to go" — rather
         * than sitting as a small fixed-size icon next to just the number. `preserveAspectRatio`
         * (the SVG default) keeps the glass itself undistorted even though `max-w` caps how wide
         * that height is allowed to render, so the text column keeps room to breathe. */}
        <PbHourglass days={days} className="h-full max-w-[84px] shrink-0" />
      </div>
    </section>
  );
}

export interface MonthPanelProps {
  currentStreakDays: number;
  activeDaysThisWeek: number;
  /** 7 weeks (oldest first), Monday–Sunday, each cell 0–3 — see `StudentDashboardStreak.heatmap`.
   *  Session-count-based, not a true "% of plan" figure (no such metric exists yet), so the
   *  legend below reads it as 4 bands rather than fabricating a 5th. */
  heatmap: number[][];
  hasData: boolean;
}

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_TITLE_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
const SELECTED_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

/** Monday of `date`'s own week (Monday = start of week, matching the heatmap's own convention). */
function mondayOf(date: Date): Date {
  const copy = startOfDay(date);
  const mondayIndex = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - mondayIndex);
  return copy;
}

/** Looks up a date's intensity in the 7-week rolling `heatmap`, assuming it was generated as of
 *  `today` (same window the backend built it with) — `null` outside that window (future dates,
 *  or further back than the heatmap covers) rather than guessing. */
function heatmapIntensityFor(heatmap: number[][], today: Date, date: Date): number | null {
  if (startOfDay(date) > startOfDay(today)) return null;
  const earliestMonday = mondayOf(today);
  earliestMonday.setDate(earliestMonday.getDate() - (heatmap.length - 1) * 7);
  const diffDays = Math.round(
    (startOfDay(date).getTime() - earliestMonday.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays < 0) return null;
  const weekIndex = Math.floor(diffDays / 7);
  const dayIndex = diffDays % 7;
  return heatmap[weekIndex]?.[dayIndex] ?? null;
}

/** Same green progression as the handoff's month heatmap (`lvl()` in `Pebble v4.dc.html`): low
 *  activity gets the lightest green, a full day gets the darkest. */
function intensityColorClass(intensity: number | null, hasData: boolean): string {
  if (!hasData || intensity === null || intensity <= 0) return 'bg-pb-surface-3';
  if (intensity === 1) return 'bg-pb-green-200';
  if (intensity === 2) return 'bg-pb-green-300';
  return 'bg-pb-green-700';
}

/**
 * @description "Month" tab content of the Your week / Month / Goal card (SCREEN_SPECS S4,
 * prototype `hvMonthBody`): the fire-streak count, a real calendar month (prev/next navigation,
 * a weekday header row directly above the day grid, big square day tiles) and a selected-day
 * line, plus the intensity legend. Content only — no card shell, since the caller renders it
 * inside the shared file-tab panel (Standards §6.9). Navigation is bounded by what `heatmap`
 * actually covers (7 rolling weeks) — Previous disables once a month has no data left to show,
 * Next disables at the current month, rather than paging into months with no data or the future.
 */
export function MonthPanel({
  currentStreakDays,
  heatmap,
  hasData,
}: Readonly<MonthPanelProps>): React.JSX.Element {
  // Frozen at mount so the "today" boundary (and the earliest-Monday math derived from it) stays
  // put while the student navigates months, instead of drifting if it ever re-ran mid-session.
  const today = useMemo(() => new Date(), []);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(startOfDay(today).toISOString());

  const displayMonth = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const earliestMonday = mondayOf(today);
  earliestMonday.setDate(earliestMonday.getDate() - (heatmap.length - 1) * 7);
  const earliestMonthStart = new Date(earliestMonday.getFullYear(), earliestMonday.getMonth(), 1);
  const prevMonth = new Date(displayMonth.getFullYear(), displayMonth.getMonth() - 1, 1);
  const prevDisabled = prevMonth < earliestMonthStart;
  const nextDisabled = monthOffset >= 0;

  const firstWeekday = (displayMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(
    displayMonth.getFullYear(),
    displayMonth.getMonth() + 1,
    0,
  ).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const dayNumber = index - firstWeekday + 1;
    if (dayNumber < 1 || dayNumber > daysInMonth) return null;
    return new Date(displayMonth.getFullYear(), displayMonth.getMonth(), dayNumber);
  });

  const selectedDate = selectedKey ? new Date(selectedKey) : null;
  const isTodaySelected =
    selectedDate !== null && startOfDay(selectedDate).getTime() === startOfDay(today).getTime();
  const todayPrefix = isTodaySelected ? 'Today, ' : '';
  const selectedText = selectedDate
    ? `${todayPrefix}${SELECTED_DAY_FORMATTER.format(selectedDate)}`
    : 'Pick a day';

  return (
    <div>
      <div className="flex items-baseline gap-1.5">
        {currentStreakDays > 0 ? (
          <span role="img" aria-label="Fire" className="self-center text-[28px] leading-none">
            🔥
          </span>
        ) : null}
        <span className="text-[34px] leading-none font-bold tracking-[-0.02em] text-pb-ink">
          {currentStreakDays}
        </span>
        <span className="text-[12px] text-pb-muted">day streak</span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMonthOffset((prev) => prev - 1)}
          disabled={prevDisabled}
          aria-label="Previous month"
          title="Previous month"
          className="relative flex size-[30px] shrink-0 items-center justify-center rounded-full border border-pb-border-strong text-pb-ink transition-colors duration-200 hover:border-pb-ink"
        >
          <svg viewBox="0 0 24 24" className="size-3.5">
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <span className="text-[13px] font-bold text-pb-ink">
          {MONTH_TITLE_FORMATTER.format(displayMonth)}
        </span>
        <button
          type="button"
          onClick={() => setMonthOffset((prev) => prev + 1)}
          disabled={nextDisabled}
          aria-label="Next month"
          title="Next month"
          className="relative flex size-[30px] shrink-0 items-center justify-center rounded-full border border-pb-border-strong text-pb-ink transition-colors duration-200 hover:border-pb-ink"
        >
          <svg viewBox="0 0 24 24" className="size-3.5">
            <path
              d="M9 5l7 7-7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="mt-3 grid grid-cols-[repeat(7,minmax(0,36px))] justify-center gap-1.5">
        {WEEKDAY_HEADERS.map((label, index) => (
          <span
            key={`${label}-${index}`}
            className="text-center text-[10px] font-semibold text-pb-muted"
          >
            {label}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`blank-${index}`} aria-hidden="true" />;
          const intensity = heatmapIntensityFor(heatmap, today, date);
          const key = startOfDay(date).toISOString();
          const isFuture = startOfDay(date) > startOfDay(today);
          const isSelected = selectedKey === key;
          return (
            <button
              key={key}
              type="button"
              disabled={isFuture}
              onClick={() => setSelectedKey(key)}
              aria-label={SELECTED_DAY_FORMATTER.format(date)}
              title={SELECTED_DAY_FORMATTER.format(date)}
              className={`aspect-square w-full max-w-[36px] rounded-lg transition-colors duration-200 ${intensityColorClass(intensity, hasData)} ${
                isSelected ? 'ring-2 ring-pb-ink ring-offset-1 ring-offset-pb-surface' : ''
              }`}
            />
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[12px] font-semibold text-pb-ink">{selectedText}</span>
        <span className="flex items-center gap-1 text-[11px] text-pb-muted">
          0%
          <span className="size-2.5 rounded-sm bg-pb-surface-3" />
          <span className="size-2.5 rounded-sm bg-pb-green-200" />
          <span className="size-2.5 rounded-sm bg-pb-green-300" />
          <span className="size-2.5 rounded-sm bg-pb-green-700" />
          100%
        </span>
      </div>
    </div>
  );
}

export interface GoalPanelProps {
  /** `null` until the student has a goal level set. */
  levelLabel: string | null;
  /** The Mock-Exam-only Estimated TOPCIT Score — `null` until the student's first attempt. */
  currentPoints: number | null;
  targetPoints: number;
  /** +42 / −10 vs an earlier score — `null` until there's an earlier Mock Exam to compare with. */
  scoreChangePoints: number | null;
  /** e.g. "since Oct 1" — paired with `scoreChangePoints`, `null` together with it. */
  scoreChangeSinceLabel: string | null;
  /** Current mastery across M1–M4 vs. the goal level's required mastery, weighted by each
   *  subject's official TOPCIT point share — a subject not yet practiced counts as 0 of its own
   *  weight rather than being left out. `percent` is truthfully 0 until the student has answered
   *  at least one question in any module — `targetPercent` is always known, so the bar still
   *  renders in that empty state. */
  masteryProgress: { percent: number; targetPercent: number };
  /** A separate, always-available rough estimate from practice mastery alone (Zen/Targeted
   *  evidence only, never Mock Exam) — rendered as a fainter fill behind the real score, never
   *  blended into it. Unofficial. */
  roughPracticeProgress: number;
}

/**
 * @description "Goal" tab content (v4.1, SCREEN_SPECS S4) of the Your week / Month / Goal card:
 * current vs. target score with a progress bar, overall mastery progress toward the goal level,
 * and the score change since an earlier date. Content only — no card shell, since the caller
 * renders it inside the shared file-tab panel (Standards §6.9). The score bar layers two fills:
 * a dark `currentPoints` fill (the real, Mock-Exam-only score) over a fainter
 * `roughPracticeProgress` fill (an unofficial practice-based rough level) — see
 * `CLOSED_DECISIONS.md` for why these are deliberately never blended into one number.
 */
export function GoalPanel({
  currentPoints,
  targetPoints,
  scoreChangePoints,
  scoreChangeSinceLabel,
  masteryProgress,
  roughPracticeProgress,
}: Readonly<GoalPanelProps>): React.JSX.Element {
  const progressPercent =
    targetPoints > 0 && currentPoints !== null
      ? Math.min(100, (currentPoints / targetPoints) * 100)
      : 0;
  const practiceProgressPercent =
    targetPoints > 0 ? Math.min(100, (roughPracticeProgress / targetPoints) * 100) : 0;
  const pointsToTarget = currentPoints === null ? null : Math.max(0, targetPoints - currentPoints);
  const masteryPercent =
    masteryProgress.targetPercent > 0
      ? Math.min(100, (masteryProgress.percent / masteryProgress.targetPercent) * 100)
      : 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[34px] leading-none font-bold tracking-[-0.02em] text-pb-ink tabular-nums">
            {currentPoints === null ? '--' : currentPoints}
            <span className="ml-1.5 text-[13px] font-medium text-pb-muted">
              now · target: {targetPoints}
            </span>
          </p>
          {scoreChangePoints !== null ? (
            <span
              className={`ml-auto text-[13px] font-bold ${
                scoreChangePoints < 0 ? 'text-pb-red-700' : 'text-pb-green-700'
              }`}
            >
              {scoreChangePoints > 0 ? '+' : ''}
              {scoreChangePoints} points
            </span>
          ) : null}
        </div>
        <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-pb-surface-3">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-pb-green-200 motion-safe:transition-[width] motion-safe:duration-700"
            style={{ width: `${practiceProgressPercent}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-pb-green-700 motion-safe:transition-[width] motion-safe:duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="mt-1 flex items-center gap-3 text-[11px] text-pb-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-pb-green-700" aria-hidden="true" />
            Mock Exam score
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-pb-green-200" aria-hidden="true" />
            Rough Practice Progress — unofficial
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[12px] text-pb-muted">
          <span>Current standing</span>
          {pointsToTarget === null ? (
            <span className="font-semibold text-pb-ink">Take a Mock Exam to get your estimate</span>
          ) : (
            <span className="font-semibold text-pb-ink">
              {pointsToTarget} points <span className="font-medium text-pb-muted">to target</span>
            </span>
          )}
        </div>
      </div>

      <div className="border-t border-pb-divider pt-4">
        <p className="text-[12px] font-semibold text-pb-ink">Mastery progress</p>
        <p className="mt-1 text-[12px] text-pb-muted">
          {masteryProgress.percent}% <span className="text-pb-muted">of</span>{' '}
          {masteryProgress.targetPercent}% goal
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-pb-surface-3">
          <div
            className="h-full rounded-full bg-pb-green-500 motion-safe:transition-[width] motion-safe:duration-700"
            style={{ width: `${masteryPercent}%` }}
          />
        </div>
      </div>

      <div className="border-t border-pb-divider pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[12px] font-semibold text-pb-ink">Score change</p>
          {scoreChangePoints !== null && scoreChangeSinceLabel ? (
            <span
              className={`ml-auto text-[12px] font-semibold ${
                scoreChangePoints < 0 ? 'text-pb-red-700' : 'text-pb-green-700'
              }`}
            >
              {scoreChangePoints > 0 ? '+' : ''}
              {scoreChangePoints} points{' '}
              <span className="font-medium text-pb-muted">{scoreChangeSinceLabel}</span>
            </span>
          ) : (
            <span className="text-[12px] text-pb-muted">Not enough history yet.</span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Below this mastery percent, an item gets the "Focus" chip (SCREEN_SPECS S4 weak threshold). */
const WEAK_THRESHOLD_PERCENT = 55;

// Recharts/SVG props elsewhere in this file need literal color strings, not Tailwind classes —
// these read the same --pb-* tokens everything else uses, so bars still flip with dark mode.
const PROFILE_CURRENT = 'var(--pb-green-500)';
const PROFILE_FOCUS = 'var(--pb-red-300)';

function moduleBarColor(percent: number | null): string {
  if (percent !== null && percent < WEAK_THRESHOLD_PERCENT) return PROFILE_FOCUS;
  return PROFILE_CURRENT;
}

const DOMAIN_ICON: Record<TopcitModuleCode, React.ComponentType<{ className?: string }>> = {
  M1: DomainSoftwareIcon,
  M2: DomainDataIcon,
  M3: DomainSecurityIcon,
  M4: DomainBusinessIcon,
};

/** One subtopic row of the Focus Area tab — a `KnowledgeMapTopic`, not a full M1–M4 domain. */
export interface FocusAreaItem {
  topicId: string;
  areaCode: TopcitModuleCode;
  /** e.g. "Normalization" — the subtopic's own name, not its parent domain's. */
  name: string;
  percent: number | null;
  /** Percentage points vs. a week ago — `null` without enough history yet. */
  changeFromPrevious: number | null;
}

export interface FocusAreaPanelProps {
  /** Already sorted weakest-first and capped to a short list by the caller. */
  items: FocusAreaItem[];
  /** Mastery the student's goal asks for — each bar's goal tick. */
  targetPercent: number;
  /** Starts a practice session scoped to that one subtopic (the row's play button). */
  onPractice: (item: FocusAreaItem) => void;
}

/**
 * @description "Focus area" tab content of the Focus area / Study radar / Benchmark card
 * (SCREEN_SPECS S4, v4.1 prototype `dvBarsBody`): subtopics sorted weakest-first (not the four
 * M1–M4 domains — `StudyRadarPanel` covers the domain level), each with its parent domain's icon,
 * a bar that fills from zero and ticks the goal, the percent, a "Focus" chip below the weak
 * threshold, and the prototype's own up/down delta since a week ago (not a play button — the
 * title itself is the click target, matching the prototype, which has no per-row action button
 * here at all). Content only — no card shell, since the caller renders it inside the shared
 * file-tab panel (Standards §6.9). Every comparison is against the student's own history and goal
 * — never anyone else's (design rule #1).
 */
export function FocusAreaPanel({
  items,
  targetPercent,
  onPractice,
}: Readonly<FocusAreaPanelProps>): React.JSX.Element {
  const ready = useAfterFirstPaint();

  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-[12px] text-pb-muted">
        Answer a few questions to see your focus areas.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {items.map((item, index) => {
        const percent = item.percent ?? 0;
        const weak = item.percent !== null && item.percent < WEAK_THRESHOLD_PERCENT;
        const change = item.changeFromPrevious;
        const up = change !== null && change >= 0;
        return (
          <div
            key={item.topicId}
            className="grid grid-cols-[44px_1fr_50px_44px] items-center gap-3.5"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-pb-surface-3">
              <TopicIcon topicName={item.name} className="text-pb-ink" size={24} />
            </span>
            <div className="min-w-0">
              <div className="mb-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPractice(item)}
                  className="truncate text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:text-pb-green-700"
                >
                  {item.name}
                </button>
                {weak ? (
                  <span className="shrink-0 rounded-full border border-pb-red-300 px-2 py-0.5 text-[10px] font-bold text-pb-red-700">
                    Focus
                  </span>
                ) : null}
              </div>
              <div className="relative h-2.5 rounded-full border border-pb-border bg-pb-surface-3">
                <div
                  className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700"
                  style={{
                    width: `${ready ? percent : 0}%`,
                    backgroundColor: moduleBarColor(item.percent),
                    transitionDelay: `${150 + index * 80}ms`,
                  }}
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-[3px] h-[14px] w-0.5 rounded-sm bg-pb-ink"
                  style={{ left: `${targetPercent}%` }}
                />
              </div>
            </div>
            <span className="text-right text-[15px] font-bold text-pb-ink tabular-nums">
              {percent}%
            </span>
            <span
              className={`text-right text-[12px] font-semibold ${
                change === null ? 'text-pb-muted' : up ? 'text-pb-green-700' : 'text-pb-red-700'
              }`}
            >
              {change === null ? 'New' : `${up ? '↑' : '↓'} ${Math.abs(change)}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export interface StudyRadarPanelProps {
  modules: StudentDashboardModuleCompetency[];
  /** Mastery the student's goal asks for — the dashed goal ring. */
  targetPercent: number;
  /** Opens a module's detail (e.g. the Knowledge Map focused on that subject). */
  onOpenModule?: (code: TopcitModuleCode) => void;
  /** Empty-state shortcuts into Zen Mode / Mock Exam to start building a profile. */
  onStartZen?: () => void;
  onStartMockExam?: () => void;
  /** Disables the "Start Mock Exam" shortcut — e.g. during the post-submission cooldown. */
  mockExamDisabled?: boolean;
}

const RADAR_GOAL = 'var(--pb-green-300)';
const RADAR_BASELINE = 'var(--pb-faint)';

/**
 * @description "Study radar" tab content of the Focus area / Study radar / Benchmark card
 * (SCREEN_SPECS S4, v4.1 prototype `dvRadarBody`): the student's current mastery per M1–M4 module
 * on a 4-point radar (current vs. baseline, plus the goal ring), and a matching list of module
 * rows (icon, code, name, percent, change since baseline). Content only — no card shell, since
 * the caller renders it inside the shared file-tab panel (Standards §6.9). Every comparison is
 * against the student's own history and goal — never anyone else's (design rule #1).
 */
export function StudyRadarPanel({
  modules,
  targetPercent,
  onOpenModule,
  onStartZen,
  onStartMockExam,
  mockExamDisabled = false,
}: Readonly<StudyRadarPanelProps>): React.JSX.Element {
  const hasMasteryData = modules.some((module) => module.percent !== null);
  const hasBaseline = modules.some((module) => module.baselinePercent !== null);

  const chartData = modules.map((module) => ({
    module: module.code,
    percent: module.percent ?? 0,
    baseline: module.baselinePercent ?? 0,
    goal: targetPercent,
  }));

  return (
    <div className="flex flex-wrap items-center justify-center gap-7">
      <div
        className="w-full max-w-[300px] shrink-0"
        style={{ aspectRatio: '268 / 252' }}
        role="img"
        aria-label={`TOPCIT competency radar: ${modules.map((module) => `${module.code} ${module.percent ?? 0}%`).join(', ')}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={chartData} outerRadius="72%">
            <PolarGrid stroke="var(--pb-border)" />
            <PolarAngleAxis
              dataKey="module"
              axisLine={false}
              tick={{ fill: 'var(--pb-ink)', fontSize: 12, fontWeight: 700 }}
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Radar
              dataKey="goal"
              stroke={RADAR_GOAL}
              strokeDasharray="4 4"
              strokeWidth={1.5}
              fill="none"
              isAnimationActive={false}
            />
            {hasBaseline ? (
              <Radar
                dataKey="baseline"
                stroke={RADAR_BASELINE}
                strokeDasharray="4 3"
                strokeWidth={1.5}
                fill="none"
                isAnimationActive
                animationDuration={700}
                animationEasing="ease-out"
              />
            ) : null}
            <Radar
              dataKey="percent"
              stroke="var(--pb-green-700)"
              strokeWidth={2.5}
              fill="var(--pb-green-700)"
              fillOpacity={0.28}
              dot={{ r: 3, fill: 'var(--pb-green-700)', strokeWidth: 0 }}
              isAnimationActive
              animationBegin={120}
              animationDuration={900}
              animationEasing="ease-out"
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex min-w-[260px] flex-1 flex-col gap-2.5 pr-8.5">
        {!hasMasteryData ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-pb-border-strong px-6 py-8 text-center">
            <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
              Your profile appears after you practice
            </p>
            <p className="mt-1 max-w-sm text-[12px] text-pb-muted">
              Answer a few questions — the diagnostic, a Study Area, or Zen Mode — and your subject
              profile shows up here, compared against where you started.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onStartZen}
                className="h-10 rounded-full bg-pb-surface-3 px-5 text-sm font-semibold text-pb-ink hover:bg-pb-border"
              >
                Try Zen Mode
              </button>
              <button
                type="button"
                onClick={mockExamDisabled ? undefined : onStartMockExam}
                disabled={mockExamDisabled}
                className="h-10 rounded-full bg-pb-green-700 px-5 text-sm font-semibold text-pb-surface hover:bg-pb-green-800 disabled:cursor-not-allowed disabled:bg-pb-surface-3 disabled:text-pb-muted disabled:hover:bg-pb-surface-3"
              >
                Start Mock Exam
              </button>
            </div>
          </div>
        ) : (
          <>
            {modules.map((module) => {
              const Icon = DOMAIN_ICON[module.code];
              const delta =
                module.percent !== null && module.baselinePercent !== null
                  ? module.percent - module.baselinePercent
                  : null;
              const deltaColor =
                delta === null || delta === 0
                  ? 'text-pb-muted'
                  : delta > 0
                    ? 'text-pb-green-700'
                    : 'text-pb-red-700';
              const content = (
                <>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3">
                    <Icon className="size-[26px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-pb-muted">{module.code}</p>
                    <p className="mt-0.5 truncate text-[12px] font-bold text-pb-ink">
                      {module.label}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[15px] font-bold text-pb-ink">{module.percent ?? 0}%</p>
                    {delta !== null ? (
                      <p className={`text-[11px] font-bold ${deltaColor}`}>
                        {delta > 0 ? `↑ ${delta}` : delta < 0 ? `↓ ${Math.abs(delta)}` : '–'}
                      </p>
                    ) : null}
                  </div>
                </>
              );
              const rowClass =
                'grid grid-cols-[40px_1fr_auto] items-center gap-3 rounded-2xl border border-pb-border bg-pb-surface px-3.5 py-2.5 text-left transition-colors duration-200';
              return onOpenModule ? (
                <button
                  key={module.code}
                  type="button"
                  onClick={() => onOpenModule(module.code)}
                  className={`${rowClass} hover:border-pb-ink hover:bg-pb-surface-2`}
                >
                  {content}
                </button>
              ) : (
                <div key={module.code} className={rowClass}>
                  {content}
                </div>
              );
            })}
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-pb-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-4 rounded-sm"
                  style={{ backgroundColor: 'var(--pb-green-700)' }}
                />
                Now
              </span>
              {hasBaseline ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-0 w-4 border-t-2 border-dashed"
                    style={{ borderColor: RADAR_BASELINE }}
                  />
                  Last attempt
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0 w-4 border-t-2 border-dashed"
                  style={{ borderColor: RADAR_GOAL }}
                />
                Your goal ({targetPercent}%)
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export interface BenchmarkPanelProps {
  yourScore: number;
  /** All users / My region / My school — see `MockExamBenchmarkGroup`. */
  groups: MockExamBenchmarkGroup[];
  /** Opens where the student sets their school and region (Account › Profile). */
  onEditProfile: () => void;
}

const BENCHMARK_SCOPE_TABS: { id: MockExamBenchmarkScope; label: string }[] = [
  { id: 'all', label: 'All users' },
  { id: 'region', label: 'My region' },
  { id: 'school', label: 'My school' },
];

/** "of all users" / "in Region VII – Central Visayas" / "at Cebu Institute of Technology". */
function benchmarkGroupPhrase(group: MockExamBenchmarkGroup): string {
  if (group.scope === 'all') return 'of all users';
  return `${group.scope === 'school' ? 'at' : 'in'} ${group.label ?? ''}`;
}

/**
 * @description "Benchmark" tab content of the Focus area / Study radar / Benchmark card
 * (v4.1 prototype `dvBenchBody`) — overrides design rule #1; see `CLOSED_DECISIONS.md`. A switch
 * between All users, My region and My school, each showing your score against an anonymized
 * distribution of that group's latest Mock Exam attempts (`MockExamService.getBenchmark`, never
 * any other student's identity or individual score, only aggregate counts/averages), plus your own
 * M1–M4 percentages against the group's averages. A group the student hasn't set up, or one too
 * small to stay anonymous, renders an honest empty state instead of numbers.
 */
export function BenchmarkPanel({
  yourScore,
  groups,
  onEditProfile,
}: Readonly<BenchmarkPanelProps>): React.JSX.Element {
  const [scope, setScope] = useState<MockExamBenchmarkScope>('all');
  const group = groups.find((candidate) => candidate.scope === scope) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <PbSegmented
        aria-label="Compare with"
        options={BENCHMARK_SCOPE_TABS}
        activeId={scope}
        onChange={(id) => setScope(id as MockExamBenchmarkScope)}
        className="self-start"
      />
      {group?.status === 'ready' ? (
        <BenchmarkGroupBody key={scope} yourScore={yourScore} group={group} />
      ) : (
        <BenchmarkGroupEmpty scope={scope} group={group} onEditProfile={onEditProfile} />
      )}
    </div>
  );
}

function BenchmarkGroupEmpty({
  scope,
  group,
  onEditProfile,
}: {
  scope: MockExamBenchmarkScope;
  group: MockExamBenchmarkGroup | null;
  onEditProfile: () => void;
}): React.JSX.Element {
  const field = scope === 'school' ? 'school' : 'region';
  if (scope !== 'all' && (!group || group.status === 'not-set')) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <p className="text-[12px] text-pb-muted">
          Add your {field} to compare with students{' '}
          {scope === 'school' ? 'at your school' : 'near you'}.
        </p>
        <button
          type="button"
          onClick={onEditProfile}
          className="pb-link text-[12px] font-semibold text-pb-green-700"
        >
          Add your {field}
        </button>
      </div>
    );
  }
  return (
    <p className="py-6 text-center text-[12px] text-pb-muted">
      {scope === 'all'
        ? 'Not enough other students have submitted a Mock Exam yet to build a benchmark.'
        : `Not enough students ${group ? benchmarkGroupPhrase(group).replace(/^of /, '') : ''} have taken a Mock Exam yet. We show this once at least ${MOCK_EXAM_BENCHMARK_MIN_GROUP_SIZE} have, so no one's score can be singled out.`}
    </p>
  );
}

/** One ready group: the score line, the distribution curve and the M1–M4 rows. */
function BenchmarkGroupBody({
  yourScore,
  group,
}: {
  yourScore: number;
  group: MockExamBenchmarkGroup;
}): React.JSX.Element {
  const { percentile, curve, rows } = group;
  const bucketWidth = 1000 / curve.length;
  const chartData = curve.map((count, index) => ({
    x: Math.round(index * bucketWidth + bucketWidth / 2),
    count,
  }));
  const yourBucketIndex = Math.min(curve.length - 1, Math.floor(yourScore / bucketWidth));
  const yourBucketCount = chartData[yourBucketIndex]?.count ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline gap-2.5">
        <span className="text-[34px] leading-none font-bold tracking-[-0.02em] text-pb-ink">
          {yourScore}
        </span>
        <span className="text-[13px] text-pb-muted">
          your estimated score ·{' '}
          <b className="font-bold text-pb-green-700">Top {Math.max(1, 100 - percentile)}%</b>{' '}
          {benchmarkGroupPhrase(group)}
        </span>
      </div>

      <div
        className="h-[160px] w-full"
        role="img"
        aria-label={`Score distribution with your score at ${yourScore}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="pb-benchmark-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--pb-green-500)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--pb-green-500)" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="x"
              type="number"
              domain={[0, 1000]}
              ticks={[0, 500, 1000]}
              tick={{ fill: 'var(--pb-muted)', fontSize: 11 }}
              axisLine={{ stroke: 'var(--pb-border-strong)' }}
              tickLine={false}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="var(--pb-ink)"
              strokeWidth={2}
              fill="url(#pb-benchmark-fill)"
              isAnimationActive
              animationDuration={700}
            />
            <ReferenceDot
              x={chartData[yourBucketIndex]?.x}
              y={yourBucketCount}
              r={5}
              fill="var(--pb-ink)"
              stroke="var(--pb-surface)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-col gap-3.5">
        {rows.map((row) => {
          const delta = row.yourPercent - row.benchmarkPercent;
          const deltaColor =
            delta > 0 ? 'text-pb-green-700' : delta < 0 ? 'text-pb-red-700' : 'text-pb-muted';
          return (
            <div
              key={row.code}
              className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_44px_48px] items-center gap-3.5"
            >
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-pb-ink">{row.code}</p>
                <p className="truncate text-[11px] text-pb-muted">{row.name}</p>
              </div>
              <div className="relative h-2.5 rounded-full border border-pb-border bg-pb-surface-3">
                <div
                  aria-hidden="true"
                  className="absolute -top-[3px] h-[16px] w-0.5 rounded-sm bg-pb-ink"
                  style={{ left: `${Math.min(100, Math.max(0, row.benchmarkPercent))}%` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 border-pb-surface bg-pb-green-500"
                  style={{ left: `${Math.min(100, Math.max(0, row.yourPercent))}%` }}
                />
              </div>
              <span className="text-right text-[15px] font-bold text-pb-ink">
                {row.yourPercent}%
              </span>
              <span className={`text-right text-[12px] font-semibold ${deltaColor}`}>
                {delta > 0 ? `+${delta}` : delta}
              </span>
            </div>
          );
        })}
        <div className="mt-1 flex flex-wrap gap-4 text-[11px] text-pb-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-2.5 bg-pb-ink" /> Benchmark
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-pb-green-500" /> You ({yourScore})
          </span>
          <span>Delta = your score minus benchmark</span>
        </div>
      </div>
    </div>
  );
}
