'use client';

export const dynamic = 'force-dynamic';

import { useQuery } from '@tanstack/react-query';
import type { StudyPlanLesson, StudyPlanModuleSummary, StudyPlanTopic } from '@topsprep/types';
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  PbGuidedTour,
  PbPagination,
  PbPopover,
  PbSegmented,
  PebbleStudentShell,
  PlayIcon,
  TopicIcon,
  type PbSegmentedOption,
  useGuidedTour,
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
/** Day-groups shown per page in the Week/All scopes' numbered pagination — the groups are
 *  already in memory (one overview fetch), this only limits what's rendered per page. */
const SCOPE_PAGE_SIZE = 3;
/** Matches Tailwind's below-`sm` (640px) range, the strip's two-day layout. */
const PHONE_MEDIA_QUERY = '(max-width: 639.98px)';

interface WeekDay {
  weekdayIndex: number;
  date: Date;
  isRestDay: boolean;
}

/** Midnight (local time) on `date`'s calendar day — lets day-level cutoffs (the exam date) compare
 *  cleanly against dates that may carry a "now" time-of-day component. */
function atMidnight(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/** `YYYY-MM-DD` → local midnight on that day (not `new Date(iso)`, which reads it as UTC and can
 *  shift the day in timezones behind UTC). `null` for a missing or malformed value. */
function parseIsoDateAsLocal(iso: string | null): Date | null {
  const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Mon-Sun week around `referenceDate`. A rest day is one unchecked in the student's `studyDays`
 *  preference (index 0 = Mon … 6 = Sun), not just Sunday — matching `MyPlanCard`'s editable
 *  weekday toggles. Each day's actual lesson count is looked up separately at render time (from
 *  `todayQueue`/`futureLessonsForDate`), not stored here — a flat per-week count would drift from
 *  what's really scheduled on any given day (the last day before the plan or the exam date runs
 *  out gets fewer, not the full count). */
function buildWeekDays(referenceDate: Date, studyDays: boolean[]): WeekDay[] {
  const monday = new Date(referenceDate);
  const mondayOffset = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - mondayOffset);
  monday.setHours(0, 0, 0, 0);

  return Array.from({ length: 7 }, (_, weekdayIndex) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + weekdayIndex);
    const isRestDay = !studyDays[weekdayIndex];
    return { weekdayIndex, date, isRestDay };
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
const GROUP_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/** Day panel's range filter (Standards' prototype `scopeTabs`): "Today" is the single selected
 *  day, "Week" the currently displayed week, "All" the whole captured plan. */
type DayScope = 'today' | 'week' | 'all';
const DAY_SCOPE_OPTIONS: PbSegmentedOption[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'all', label: 'All' },
];

/** Maps one entry of the suggested plan's full ranked topic list (`StudyPlanOverview.topics`)
 *  into the Day panel's lesson-row shape, for future days — the backend only assigns real lesson
 *  rows to `todayQueue`, so future days are projected client-side from the same ranked plan. */
function topicToLesson(
  topic: StudyPlanTopic,
  moduleSummaries: StudyPlanModuleSummary[],
): StudyPlanLesson {
  const moduleName =
    moduleSummaries.find((summary) => summary.code === topic.moduleCode)?.name ?? topic.moduleCode;
  return {
    id: topic.id,
    domainCode: topic.moduleCode,
    category: moduleName,
    title: topic.name,
    whyText:
      topic.status === 'priority'
        ? 'Recommended because this is currently one of your weakest areas.'
        : 'Next up in your suggested study plan.',
    completed: false,
    topicId: topic.id,
  };
}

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
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3.5 rounded-2xl border border-pb-border bg-pb-surface p-4 text-left transition-[background,border-color] duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-ink">
        <TopicIcon topicName={lesson.title} sectionName={lesson.category} size={20} />
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        <span className="block truncate text-[12px] text-pb-muted">
          <span className="font-bold text-pb-green-700">{lesson.domainCode}</span> ·{' '}
          {lesson.category}
        </span>
        <span className="mt-0.5 block text-[15px] font-bold text-pb-ink">{lesson.title}</span>
        <span className="mt-1 block text-[12px] text-pb-muted">{lesson.whyText}</span>
      </span>
      {lesson.completed ? (
        <span className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full bg-pb-green-50 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
          Completed
          <CheckIcon className="size-3" />
        </span>
      ) : null}
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-pb-green-700 text-white"
      >
        <PlayIcon className="size-4" />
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
  const [tourOpen, setTourOpen] = useGuidedTour('plan', shellProps.identity.email);
  const [dayScope, setDayScope] = useState<DayScope>('today');
  const [scopePage, setScopePage] = useState(1);

  const overviewQuery = useQuery({
    queryKey: ['study-plan', 'overview'],
    queryFn: ({ signal }) => fetchStudyPlanOverview(signal),
  });
  const overview = overviewQuery.data ?? EMPTY_STUDY_PLAN_OVERVIEW;

  // Reused for the calendar popover's "Exam" marker and "Sessions"/"All done" dots (Standards'
  // calendar legend) — same data the Dashboard's Month tab already shows, not a new concept.
  const { data: dashboardOverview } = useStudentDashboardOverview();
  const { heatmap, hasData: heatmapHasData } = dashboardOverview.streak;
  // The student's actual chosen date (`YYYY-MM-DD`, same value as My plan's date field), read as a
  // local calendar day. Not "today + countdown days": that count is rounded down from the current
  // time, so it landed a day off the date the student picked.
  const examDate = parseIsoDateAsLocal(overview.studyPlanPreferences.targetExamDate);
  // Normalized to midnight once, up front — both the week strip and the future-day projection
  // below need a pure calendar-day cutoff, not one that drifts with "now"'s time-of-day.
  const examDateAtMidnight = examDate ? atMidnight(examDate) : null;

  const weekDays = buildWeekDays(weekAnchor, overview.studyPlanPreferences.studyDays);
  const isCurrentWeek = weekDays.some((day) => isSameDay(day.date, today));
  const selectedDay = weekDays.find((day) => isSameDay(day.date, selectedDate)) ?? weekDays[0];
  const isSelectedToday = Boolean(selectedDay && isSameDay(selectedDay.date, today));
  const isFutureDay =
    Boolean(selectedDay) && !isSelectedToday && (selectedDay?.date ?? today) > today;
  // Phones show two days of the week strip: the selected day and the one after it (or the one
  // before, when Sunday is selected).
  const selectedIndex = Math.max(
    0,
    weekDays.findIndex((day) => isSameDay(day.date, selectedDate)),
  );
  const mobilePairStart = Math.min(selectedIndex, weekDays.length - MOBILE_VISIBLE_DAYS);

  // The entire suggested plan still ahead of today's queue, in rank order — `todayQueue`'s topics
  // are excluded so the same topic never shows up twice across today and a future day.
  const remainingTopics = overview.topics.filter(
    (topic) =>
      topic.status !== 'strong' &&
      !overview.todayQueue.some((lesson) => lesson.topicId === topic.id),
  );

  // `todayQueue` plus every future day's projected lessons, walking `remainingTopics` forward
  // from tomorrow and assigning `weekdayLessonCount` topics to each non-rest weekday until the
  // suggested plan runs out, or until the exam date is reached — whichever comes first. Without
  // that exam-date stop, a long remaining-topics list keeps getting projected onto weekdays well
  // past the exam (the backend has no per-day history/schedule beyond today, so future days are
  // projected client-side from the same ranked plan, with no cutoff of its own).
  const planGroups: { date: Date; lessons: StudyPlanLesson[] }[] = [];
  if (overview.todayQueue.length > 0)
    planGroups.push({ date: today, lessons: overview.todayQueue });
  if (overview.weekdayLessonCount > 0) {
    const { studyDays } = overview.studyPlanPreferences;
    const cursor = new Date(today);
    cursor.setDate(cursor.getDate() + 1);
    let offset = 0;
    while (
      offset < remainingTopics.length &&
      (!examDateAtMidnight || atMidnight(cursor).getTime() < examDateAtMidnight.getTime())
    ) {
      // Monday-first, matching `studyDays`'s own indexing (and `buildWeekDays`'s `isRestDay`) —
      // only an actual study day gets lessons assigned, not every non-Sunday day.
      const weekdayIndex = (cursor.getDay() + 6) % 7;
      if (studyDays[weekdayIndex]) {
        const slice = remainingTopics.slice(offset, offset + overview.weekdayLessonCount);
        if (slice.length > 0) {
          planGroups.push({
            date: new Date(cursor),
            lessons: slice.map((topic) => topicToLesson(topic, overview.moduleSummaries)),
          });
        }
        offset += overview.weekdayLessonCount;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  function futureLessonsForDate(date: Date): StudyPlanLesson[] {
    return planGroups.find((group) => isSameDay(group.date, date))?.lessons ?? [];
  }

  const weekGroups = planGroups.filter((group) =>
    weekDays.some((day) => isSameDay(day.date, group.date)),
  );
  const scopeGroups = dayScope === 'week' ? weekGroups : dayScope === 'all' ? planGroups : [];
  const scopeTitle =
    dayScope === 'week'
      ? isCurrentWeek
        ? 'This week'
        : `Week of ${MONTH_DAY_FORMATTER.format(weekDays[0]?.date ?? today)}`
      : 'All sessions';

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
    setScopePage(1);
  }

  /** The week strip's arrows: a whole week on wider screens; on phones, where only two days
   *  fit (see `mobilePairStart`), they step the selected day by two instead. */
  function stepStrip(direction: 1 | -1): void {
    if (window.matchMedia(PHONE_MEDIA_QUERY).matches) {
      const next = new Date(selectedDate);
      next.setDate(next.getDate() + direction * MOBILE_VISIBLE_DAYS);
      setSelectedDate(next);
      setWeekAnchor(next);
      setScopePage(1);
      return;
    }
    shiftWeek(direction * 7);
  }

  function selectDate(date: Date): void {
    setSelectedDate(date);
    setWeekAnchor(date);
    setScopePage(1);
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
                      // (screenshots/10-study-plan-calendar): today is a green-filled box, the
                      // selected day an ink outline (both when today is selected).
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
                              ? 'border-pb-ink'
                              : isExam
                                ? 'border-pb-red-300'
                                : isToday
                                  ? 'border-pb-green-200'
                                  : 'border-transparent'
                          } ${
                            isToday
                              ? 'bg-pb-green-200'
                              : isSelected
                                ? ''
                                : 'hover:bg-pb-surface-2'
                          } ${
                            isSelected || isExam || isToday
                              ? 'font-bold text-pb-ink'
                              : inMonth
                                ? 'text-pb-ink'
                                : 'text-pb-faint'
                          }`}
                        >
                          <span className="leading-none">{date.getDate()}</span>
                          <span
                            aria-hidden="true"
                            className={`size-[5px] rounded-full ${
                              isAllDone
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
                    <span className="size-2.5 rounded-[3px] bg-pb-green-200" />
                    Today
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-[3px] border-[1.5px] border-pb-ink" />
                    Selected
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

          {!isSelectedToday ? (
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
              // No backend history of what was actually scheduled on a past day — the activity
              // heatmap (real session data, same source as the calendar popover's dots) is the
              // only genuine signal of whether anything happened, so a past study day with no
              // recorded activity is "Empty" rather than assumed "Done".
              const pastIntensity = isPast ? heatmapIntensityFor(heatmap, today, day.date) : null;
              const isEmptyPastDay = isPast && !day.isRestDay && !pastIntensity;
              const isDone = isPast && !day.isRestDay && Boolean(pastIntensity);
              const isExamDay = Boolean(examDate && isSameDay(day.date, examDate));
              // Strictly after the exam date — once the exam is over there's nothing left for the
              // plan to suggest, so the tile shows no label at all (not "Rest", not "0 lessons").
              const isPastExam = Boolean(
                examDateAtMidnight && atMidnight(day.date).getTime() > examDateAtMidnight.getTime(),
              );
              // The real count for this specific day — `today`'s actual queue, or whatever the
              // future-day projection actually assigned it (which can be fewer than a flat
              // per-week count on the last day before the plan or the exam date runs out).
              const dayLessonCount = isToday
                ? overview.todayQueue.length
                : futureLessonsForDate(day.date).length;
              return (
                <button
                  key={day.date.toISOString()}
                  type="button"
                  onClick={() => selectDate(day.date)}
                  className={`flex flex-col items-center gap-0 rounded-2xl border-[1.5px] px-3 py-4 transition-colors duration-200 ${
                    shownOnPhone ? '' : 'max-sm:hidden'
                  } ${
                    // Today is always the green-filled tile; the selected day gets the ink border.
                    selected
                      ? 'border-pb-ink'
                      : isToday
                        ? 'border-pb-green-200'
                        : isExamDay
                          ? 'border-pb-red-300'
                          : isPast
                            ? 'border-pb-border'
                            : 'border-pb-border hover:border-pb-border-strong'
                  } ${
                    isToday
                      ? 'bg-pb-green-200'
                      : isExamDay
                        ? 'bg-pb-red-50'
                        : isPast
                          ? 'bg-pb-surface-3'
                          : 'bg-pb-surface'
                  }`}
                >
                  <span
                    className={`text-[12px] font-semibold ${isPast && !selected ? 'text-pb-faint' : 'text-pb-muted'}`}
                  >
                    {isToday ? 'Today' : WEEKDAY_SHORT_LABELS[day.weekdayIndex]}
                  </span>
                  <span
                    className={`text-[20px] font-bold ${isPast && !selected ? 'text-pb-faint' : 'text-pb-ink'}`}
                  >
                    {day.date.getDate()}
                  </span>
                  <span
                    className={`truncate text-[11px] font-semibold ${
                      isExamDay
                        ? 'text-pb-red-700'
                        : isPastExam
                          ? 'text-pb-faint'
                          : day.isRestDay || isEmptyPastDay
                            ? 'text-pb-faint'
                            : isDone
                              ? 'text-pb-green-700'
                              : isToday
                                ? 'text-pb-green-700'
                                : 'text-pb-muted'
                    }`}
                  >
                    {isExamDay
                      ? 'TOPCIT exam'
                      : isPastExam
                        ? ''
                        : day.isRestDay
                          ? 'Rest'
                          : isEmptyPastDay
                            ? 'Empty'
                            : isDone
                              ? 'Done'
                              : `${dayLessonCount} lesson${dayLessonCount === 1 ? '' : 's'}`}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[17px] font-bold text-pb-ink">
                {dayScope !== 'today'
                  ? scopeTitle
                  : isSelectedToday
                    ? 'Today'
                    : FULL_DATE_FORMATTER.format(selectedDate)}
                {dayScope === 'today' && isSelectedToday
                  ? `, ${MONTH_DAY_FORMATTER.format(selectedDate)}`
                  : ''}
              </h2>
              <PbSegmented
                options={DAY_SCOPE_OPTIONS}
                activeId={dayScope}
                onChange={(id) => {
                  setDayScope(id as DayScope);
                  setScopePage(1);
                }}
                aria-label="Session range"
              />
            </div>

            {overviewQuery.isPending ? (
              <div className="flex flex-col gap-3">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="h-[76px] animate-pulse rounded-2xl bg-pb-surface-3" />
                ))}
              </div>
            ) : dayScope !== 'today' ? (
              scopeGroups.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {scopeGroups
                    .slice((scopePage - 1) * SCOPE_PAGE_SIZE, scopePage * SCOPE_PAGE_SIZE)
                    .map((group) => (
                      <div key={group.date.toISOString()} className="flex flex-col gap-3">
                        <p className="text-[12px] font-semibold text-pb-muted">
                          {isSameDay(group.date, today)
                            ? 'Today'
                            : GROUP_DATE_FORMATTER.format(group.date)}
                        </p>
                        {group.lessons.map((lesson) => (
                          <DaySessionRow
                            key={lesson.id}
                            lesson={lesson}
                            onClick={() => goToLesson(lesson)}
                          />
                        ))}
                      </div>
                    ))}
                  <PbPagination
                    page={scopePage}
                    pageSize={SCOPE_PAGE_SIZE}
                    totalItems={scopeGroups.length}
                    onPageChange={setScopePage}
                  />
                </div>
              ) : (
                <EmptyPanel
                  message={
                    dashboardOverview.countdown.examHasPassed
                      ? 'Your exam date has passed — set a new one below to get a new plan.'
                      : dayScope === 'week'
                        ? 'Nothing planned this week yet.'
                        : "You've worked through your entire suggested plan — nice work!"
                  }
                />
              )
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
                <EmptyPanel
                  message={
                    dashboardOverview.countdown.examHasPassed
                      ? 'Your exam date has passed — set a new one below to get a new plan.'
                      : 'Nothing scheduled for today yet.'
                  }
                />
              )
            ) : isFutureDay && !selectedDay?.isRestDay ? (
              (() => {
                const futureLessons = futureLessonsForDate(selectedDate);
                return futureLessons.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {futureLessons.map((lesson) => (
                      <DaySessionRow
                        key={lesson.id}
                        lesson={lesson}
                        onClick={() => goToLesson(lesson)}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyPanel
                    message={
                      dashboardOverview.countdown.examHasPassed
                        ? 'Your exam date has passed — set a new one below to get a new plan.'
                        : "You've worked through your entire suggested plan — nice work!"
                    }
                  />
                );
              })()
            ) : selectedDay?.isRestDay ? (
              <EmptyPanel message="Rest day — nothing scheduled." />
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
