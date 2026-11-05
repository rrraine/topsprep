'use client';

export const dynamic = 'force-dynamic';

import { useQuery } from '@tanstack/react-query';
import type { StudyPlanLesson } from '@topsprep/types';
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CodeIcon,
  DatabaseIcon,
  GearIcon,
  LockIcon,
  PbGuidedTour,
  PbPopover,
  PebbleStudentShell,
  PlayIcon,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { useStudentDashboardOverview } from '../../lib/hooks/use-student-dashboard-overview';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { EMPTY_STUDY_PLAN_OVERVIEW, fetchStudyPlanOverview } from '../../lib/study-plan-api';
import {
  singleTopicPracticeConfig,
  writePendingTargetedConfig,
} from '../../lib/targeted-practice-config';
import { MyPlanCard } from './_components/MyPlanCard';

/** Week-strip days shown at once on phones, where seven don't fit. */
const MOBILE_VISIBLE_DAYS = 2;
/** Matches Tailwind's below-`sm` (640px) range, the strip's two-day layout. */
const PHONE_MEDIA_QUERY = '(max-width: 639.98px)';

interface WeekDay {
  weekdayIndex: number;
  date: Date;
  lessonCount: number;
  isRestDay: boolean;
}

/** Mon-Sun week around `referenceDate`. Every non-rest day shows the same `lessonCount` — the
 *  backend only models today's real queue, not a per-day history (see `StudyPlanOverview.
 *  weekdayLessonCount`'s doc comment). Sunday is always a rest day. */
function buildWeekDays(referenceDate: Date, lessonCount: number): WeekDay[] {
  const monday = new Date(referenceDate);
  const mondayOffset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - mondayOffset);
  monday.setHours(0, 0, 0, 0);

  return Array.from({ length: 7 }, (_, weekdayIndex) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + weekdayIndex);
    const isRestDay = weekdayIndex === 6;
    return { weekdayIndex, date, lessonCount: isRestDay ? 0 : lessonCount, isRestDay };
  });
}

const WEEKDAY_SHORT_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_HEADER_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const DAY_ORDINAL_FORMATTER = new Intl.DateTimeFormat('en-US', { day: 'numeric' });
const MONTH_YEAR_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
});

const DOMAIN_ICON: Record<
  StudyPlanLesson['domainCode'],
  React.ComponentType<{ className?: string }>
> = {
  M1: CodeIcon,
  M2: DatabaseIcon,
  M3: LockIcon,
  M4: GearIcon,
};

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfWeek(date: Date): Date {
  const start = new Date(date);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  return start;
}

function weekRangeLabel(days: WeekDay[]): string {
  const start = days[0]?.date;
  const end = days[6]?.date;
  if (!start || !end) return '';
  if (start.getMonth() === end.getMonth()) {
    return `${MONTH_DAY_FORMATTER.format(start)} – ${DAY_ORDINAL_FORMATTER.format(end)}`;
  }
  return `${MONTH_DAY_FORMATTER.format(start)} – ${MONTH_DAY_FORMATTER.format(end)}`;
}

/** 6 full Mon-first weeks (42 dates) covering `monthDate`'s month, for the calendar popover. */
function monthGridDates(monthDate: Date): Date[] {
  const firstOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const gridStart = startOfWeek(firstOfMonth);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

/** Looks up `date`'s 0–3 activity intensity in the dashboard's 7-rolling-week heatmap (same data
 *  as the dashboard's Month tab — reused here, not refetched/duplicated as a separate backend
 *  concept). `null` for a date the heatmap doesn't cover (future dates, or further back than its
 *  window) rather than guessing "no activity". */
function heatmapIntensityFor(heatmap: number[][], today: Date, date: Date): number | null {
  const startOfDayTime = (d: Date): number => new Date(d).setHours(0, 0, 0, 0);
  if (startOfDayTime(date) > startOfDayTime(today)) return null;
  const earliestMonday = startOfWeek(today);
  earliestMonday.setDate(earliestMonday.getDate() - (heatmap.length - 1) * 7);
  const diffDays = Math.round(
    (startOfDayTime(date) - earliestMonday.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays < 0) return null;
  const weekIndex = Math.floor(diffDays / 7);
  const dayIndex = diffDays % 7;
  return heatmap[weekIndex]?.[dayIndex] ?? null;
}

/**
 * Session row for the Day panel (Standards §S5/§6.12-adjacent): a category icon tile, eyebrow +
 * title + "Why: …" line, and a decorative outlined play button. Distinct from `PbSectionRow`
 * (number-tile shape used by Progress's Biggest gain) — this screen's reference screenshot
 * (`09-study-plan.jpg`) uses a category icon instead, not a domain-code/section-number tile.
 */
function DaySessionRow({
  lesson,
  onClick,
}: {
  lesson: StudyPlanLesson;
  onClick: () => void;
}): React.JSX.Element {
  const Icon = DOMAIN_ICON[lesson.domainCode];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3.5 rounded-2xl border border-pb-border bg-pb-surface p-4 text-left transition-[background,border-color] duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-ink">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        <span className="block truncate text-[12px] text-pb-muted">{lesson.category}</span>
        <span className="mt-0.5 block text-[15px] font-bold text-pb-ink">{lesson.title}</span>
        <span className="mt-1 block text-[12px] text-pb-muted">{lesson.whyText}</span>
      </span>
      {lesson.completed ? (
        <span className="mt-0.5 shrink-0 rounded-full bg-pb-green-50 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
          Completed
        </span>
      ) : null}
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border border-pb-border-strong text-pb-ink"
      >
        <PlayIcon className="size-3.5" />
      </span>
    </button>
  );
}

function EmptyPanel({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-pb-border-strong bg-pb-surface px-4 py-5 text-center text-[12px] text-pb-muted">
      {message}
    </div>
  );
}

export default function StudyPlanPage(): React.JSX.Element {
  const router = useRouter();
  const shellProps = useStudentShellProps('study-plan');
  const today = new Date();

  const [weekAnchor, setWeekAnchor] = useState(today);
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarTriggerRef = useRef<HTMLButtonElement>(null);
  const [calendarMonth, setCalendarMonth] = useState(today);
  const [tourOpen, setTourOpen] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ['study-plan', 'overview'],
    queryFn: ({ signal }) => fetchStudyPlanOverview(signal),
  });
  const overview = overviewQuery.data ?? EMPTY_STUDY_PLAN_OVERVIEW;

  // Reused for the calendar popover's "Exam" marker and "Sessions"/"All done" dots (Standards'
  // calendar legend) — same data the Dashboard's Month tab already shows, not a new concept.
  const { data: dashboardOverview } = useStudentDashboardOverview();
  const { heatmap, hasData: heatmapHasData } = dashboardOverview.streak;
  const examDateLabel = dashboardOverview.countdown.examDateLabel;
  const examDate = examDateLabel
    ? new Date(new Date(today).setDate(today.getDate() + dashboardOverview.countdown.days))
    : null;

  const weekDays = buildWeekDays(weekAnchor, overview.weekdayLessonCount);
  const isCurrentWeek = weekDays.some((day) => isSameDay(day.date, today));
  const selectedDay = weekDays.find((day) => isSameDay(day.date, selectedDate)) ?? weekDays[0];
  const isSelectedToday = Boolean(selectedDay && isSameDay(selectedDay.date, today));
  // Phones show two days of the week strip: the selected day and the one after it (or the one
  // before, when Sunday is selected).
  const selectedIndex = Math.max(
    0,
    weekDays.findIndex((day) => isSameDay(day.date, selectedDate)),
  );
  const mobilePairStart = Math.min(selectedIndex, weekDays.length - MOBILE_VISIBLE_DAYS);

  function goToLesson(lesson: StudyPlanLesson): void {
    if (lesson.topicId) {
      writePendingTargetedConfig(singleTopicPracticeConfig(lesson.domainCode, lesson.topicId));
      router.push('/practice/targeted');
    } else {
      router.push('/practice/zen');
    }
  }

  function shiftWeek(deltaDays: number): void {
    const next = new Date(weekAnchor);
    next.setDate(next.getDate() + deltaDays);
    setWeekAnchor(next);
  }

  /** The week strip's arrows: a whole week on wider screens; on phones, where only two days
   *  fit (see `mobilePairStart`), they step the selected day by two instead. */
  function stepStrip(direction: 1 | -1): void {
    if (window.matchMedia(PHONE_MEDIA_QUERY).matches) {
      const next = new Date(selectedDate);
      next.setDate(next.getDate() + direction * MOBILE_VISIBLE_DAYS);
      setSelectedDate(next);
      setWeekAnchor(next);
      return;
    }
    shiftWeek(direction * 7);
  }

  function selectDate(date: Date): void {
    setSelectedDate(date);
    setWeekAnchor(date);
    setCalendarOpen(false);
  }

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">Study plan</h1>
          <p className="text-[13px] text-pb-muted">
            Suggested lessons for you, built from your performance.
          </p>
        </div>

        <div id="p-week" className="flex flex-wrap items-center gap-2">
          <div className="relative w-fit">
            <button
              ref={calendarTriggerRef}
              type="button"
              aria-expanded={calendarOpen}
              onClick={() => setCalendarOpen((open) => !open)}
              className="flex h-10 items-center gap-2 rounded-full border border-pb-border bg-pb-surface pr-4 pl-3.5 text-[13px] font-bold text-pb-ink transition-colors duration-200 hover:border-pb-ink"
            >
              <CalendarIcon className="size-4 text-pb-muted" />
              {isCurrentWeek ? (
                <>
                  <span className="font-medium text-pb-muted">This week</span>
                  <span className="h-4 w-px bg-pb-border" />
                </>
              ) : null}
              <span>{weekRangeLabel(weekDays)}</span>
              <ChevronDownIcon
                className={`size-3 text-pb-muted transition-transform duration-200 ${calendarOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <PbPopover
              open={calendarOpen}
              onClose={() => setCalendarOpen(false)}
              align="left"
              widthClassName="w-[340px]"
              aria-label="Choose a date"
              triggerRef={calendarTriggerRef}
            >
              <div className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1),
                      )
                    }
                    className="flex size-7 items-center justify-center rounded-full text-pb-muted hover:bg-pb-surface-2 hover:text-pb-ink"
                  >
                    <ChevronLeftIcon className="size-3.5" />
                  </button>
                  <p className="text-[13px] font-bold text-pb-ink">
                    {MONTH_YEAR_FORMATTER.format(calendarMonth)}
                  </p>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setCalendarMonth(
                        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
                      )
                    }
                    className="flex size-7 items-center justify-center rounded-full text-pb-muted hover:bg-pb-surface-2 hover:text-pb-ink"
                  >
                    <ChevronLeftIcon className="size-3.5 rotate-180" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {WEEKDAY_HEADER_LABELS.map((label) => (
                    <span key={label} className="text-[10px] text-pb-muted">
                      {label}
                    </span>
                  ))}
                  {monthGridDates(calendarMonth).map((date) => {
                    const inMonth = date.getMonth() === calendarMonth.getMonth();
                    const isToday = isSameDay(date, today);
                    const isSelected = isSameDay(date, selectedDate);
                    const isExam = Boolean(examDate && isSameDay(date, examDate));
                    const intensity = heatmapIntensityFor(heatmap, today, date);
                    const isAllDone = heatmapHasData && intensity !== null && intensity >= 3;
                    const hasSessions = heatmapHasData && intensity !== null && intensity > 0;
                    return (
                      // One 40px box per day holding both the number and its dot
                      // (screenshots/10-study-plan-calendar): the selected day is a filled box
                      // with an ink outline, today an outline only.
                      <button
                        key={date.toISOString()}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => selectDate(date)}
                        className="flex justify-center py-0.5"
                      >
                        <span
                          className={`flex size-10 flex-col items-center justify-center gap-[3px] rounded-[10px] border-[1.5px] text-[12px] transition-colors duration-200 ${
                            isSelected
                              ? 'border-pb-ink bg-pb-green-200 font-bold text-pb-ink'
                              : isToday
                                ? 'border-pb-ink font-bold text-pb-ink'
                                : inMonth
                                  ? 'border-transparent text-pb-ink hover:bg-pb-surface-2'
                                  : 'border-transparent text-pb-faint hover:bg-pb-surface-2'
                          }`}
                        >
                          <span className="leading-none">{date.getDate()}</span>
                          <span
                            aria-hidden="true"
                            className={`size-[5px] rounded-full ${
                              isExam
                                ? 'border-[1.5px] border-pb-red-300'
                                : isAllDone
                                  ? 'bg-pb-green-500'
                                  : hasSessions
                                    ? 'bg-pb-faint'
                                    : 'bg-transparent'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 border-t border-pb-divider pt-3 text-[11px] text-pb-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-[3px] border-[1.5px] border-pb-ink" />
                    Today
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full border-[1.5px] border-pb-red-300" />
                    Exam
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-[5px] rounded-full bg-pb-faint" />
                    Sessions
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-[5px] rounded-full bg-pb-green-500" />
                    All done
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-pb-divider pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonth(today);
                      selectDate(today);
                    }}
                    className="text-[12px] font-semibold text-pb-green-700 hover:underline"
                  >
                    Go to today
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="text-[12px] font-semibold text-pb-muted hover:text-pb-ink"
                  >
                    Close
                  </button>
                </div>
              </div>
            </PbPopover>
          </div>

          {!isCurrentWeek ? (
            <button
              type="button"
              onClick={() => {
                setWeekAnchor(today);
                setSelectedDate(today);
              }}
              className="flex h-10 items-center rounded-full border border-pb-border bg-pb-surface px-4 text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
            >
              Go to today
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous"
            onClick={() => stepStrip(-1)}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-pb-muted hover:bg-pb-surface-2 hover:text-pb-ink"
          >
            <ChevronLeftIcon className="size-4" />
          </button>

          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-7">
            {weekDays.map((day, index) => {
              const shownOnPhone =
                index >= mobilePairStart && index < mobilePairStart + MOBILE_VISIBLE_DAYS;
              const selected = isSameDay(day.date, selectedDate);
              const isToday = isSameDay(day.date, today);
              const isPast = day.date < today && !isToday;
              return (
                <button
                  key={day.date.toISOString()}
                  type="button"
                  onClick={() => selectDate(day.date)}
                  className={`flex flex-col items-center gap-1 rounded-2xl border-[1.5px] px-2 py-3 transition-colors duration-200 ${
                    shownOnPhone ? '' : 'max-sm:hidden'
                  } ${
                    selected
                      ? 'border-pb-green-200 bg-pb-green-200'
                      : isToday
                        ? 'border-pb-ink bg-pb-surface'
                        : 'border-pb-border bg-pb-surface hover:border-pb-border-strong'
                  } ${isPast && !selected ? 'opacity-60' : ''}`}
                >
                  <span className="text-[11px] font-semibold text-pb-muted">
                    {isToday ? 'Today' : WEEKDAY_SHORT_LABELS[day.weekdayIndex]}
                  </span>
                  <span className="text-[16px] font-bold text-pb-ink">{day.date.getDate()}</span>
                  <span
                    className={`truncate text-[10px] ${selected ? 'font-semibold text-pb-green-700' : 'text-pb-muted'}`}
                  >
                    {day.isRestDay
                      ? 'Rest'
                      : isPast
                        ? 'Done'
                        : `${day.lessonCount} lesson${day.lessonCount === 1 ? '' : 's'}`}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Next"
            onClick={() => stepStrip(1)}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-pb-muted hover:bg-pb-surface-2 hover:text-pb-ink"
          >
            <ChevronLeftIcon className="size-4 rotate-180" />
          </button>
        </div>

        <div className="flex flex-wrap items-start gap-5">
          <div id="p-day" className="flex min-w-0 flex-[2_1_420px] flex-col gap-3">
            <h2 className="text-[17px] font-bold text-pb-ink">
              {isSelectedToday ? 'Today' : FULL_DATE_FORMATTER.format(selectedDate)}
              {isSelectedToday ? `, ${MONTH_DAY_FORMATTER.format(selectedDate)}` : ''}
            </h2>

            {overviewQuery.isPending ? (
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="h-[76px] animate-pulse rounded-2xl bg-pb-surface-3" />
                ))}
              </div>
            ) : isSelectedToday ? (
              overview.todayQueue.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {overview.todayQueue.map((lesson) => (
                    <DaySessionRow
                      key={lesson.id}
                      lesson={lesson}
                      onClick={() => goToLesson(lesson)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyPanel message="Nothing scheduled for today yet." />
              )
            ) : (
              <EmptyPanel message="Nothing scheduled for this day yet." />
            )}
          </div>

          <MyPlanCard
            preferences={overview.studyPlanPreferences}
            onSaved={() => void overviewQuery.refetch()}
          />
        </div>
      </div>

      <PbGuidedTour steps={GUIDED_TOURS.plan} open={tourOpen} onClose={() => setTourOpen(false)} />
    </PebbleStudentShell>
  );
}
