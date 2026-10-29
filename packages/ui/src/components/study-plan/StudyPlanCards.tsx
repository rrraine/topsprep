import type { StudyPlanModuleSummary, StudyPlanTopic, TopcitModuleCode } from '@topsprep/types';
import { useMemo, useState } from 'react';
import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ClipboardIcon } from '../icons/ClipboardIcon';
import { CodeIcon } from '../icons/CodeIcon';
import { DatabaseIcon } from '../icons/DatabaseIcon';
import { ShieldIcon } from '../icons/ShieldIcon';

// ---------------------------------------------------------------------------
// Your Priority
// ---------------------------------------------------------------------------

export interface StudyPriorityCardProps {
  /** `null` until there's a personalized recommendation — renders the pretest prompt instead. */
  readonly topicName: string | null;
  readonly moduleLabel: string | null;
  readonly competencyPercent: number | null;
  readonly reasonText: string | null;
  readonly recommendedTopicCount: number;
  readonly estimatedMinutes: number;
  /** Called when Continue is clicked. The host may route to the placeholder session before a
   *  personalized recommendation exists. */
  readonly onContinue?: () => void;
}

/**
 * @description "Your Priority" hero card: the single top recommended topic, its module tag,
 * competency bar, and a "Continue" CTA. The CTA remains available in the empty state so the
 * placeholder Study Session can be reviewed before the recommendation service is connected.
 * @param props - The priority recommendation (nullable until the pretest/adaptive engine has run).
 */
export function StudyPriorityCard({
  topicName,
  moduleLabel,
  competencyPercent,
  reasonText,
  recommendedTopicCount,
  estimatedMinutes,
  onContinue,
}: StudyPriorityCardProps): React.JSX.Element {
  const percent = competencyPercent ?? 0;
  return (
    <div className="flex flex-col gap-4 rounded-[22px] bg-pb-ink p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {moduleLabel ? (
          <p className="text-[12px] font-semibold tracking-[0.3px] text-pb-green-500 uppercase">
            {moduleLabel}
          </p>
        ) : null}

        <p className="text-[18px] font-bold text-pb-surface">
          {topicName ?? "You don't have a priority yet"}
        </p>

        <p className="text-[13px] text-pb-surface/70">
          {topicName
            ? `${percent}% competency · ${reasonText ?? 'Recommended based on your progress.'}`
            : 'Complete your pretest to get a personalized recommendation.'}
        </p>

        <div className="h-1.5 w-full max-w-[520px] rounded-full bg-pb-surface/15">
          <div
            className="h-full rounded-full bg-pb-green-500 transition-[width] duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        <p className="text-[12px] text-pb-surface/70">
          {recommendedTopicCount > 0
            ? `${recommendedTopicCount} recommended topics · ~${estimatedMinutes} min`
            : 'No recommended topics yet'}
        </p>
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-pb-green-700 px-5 text-[13px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-green-800"
      >
        Continue
        <ArrowRightIcon className="size-4" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// TOPCIT Syllabus module summaries
// ---------------------------------------------------------------------------

export interface SyllabusModuleCardProps {
  readonly code: TopcitModuleCode;
  readonly name: string;
  readonly questionsCompleted: number;
  readonly questionsTotal: number;
}

const MODULE_ICON: Record<TopcitModuleCode, React.ComponentType<{ className?: string }>> = {
  M1: CodeIcon,
  M2: DatabaseIcon,
  M3: ShieldIcon,
  M4: ClipboardIcon,
};

// Decorative domain tints only (Standards §2.2 "Domain colors") — never reused for text/UI color.
const MODULE_DOMAIN_VAR: Record<TopcitModuleCode, string> = {
  M1: 'var(--pb-domain-sw)',
  M2: 'var(--pb-domain-data)',
  M3: 'var(--pb-domain-sec)',
  M4: 'var(--pb-domain-biz)',
};

/**
 * @description One "TOPCIT Syllabus" summary card: module icon/code, name, a
 * questions-completed fraction, and a progress bar. Renders "0/0" and an empty bar whenever
 * either count is 0 — this is per-student progress, not syllabus content, so it must never show
 * a mock fraction before the student has actually answered anything in this module.
 * @param props - The module's identity and completion counts.
 */
export function SyllabusModuleCard({
  code,
  name,
  questionsCompleted,
  questionsTotal,
}: SyllabusModuleCardProps): React.JSX.Element {
  const Icon = MODULE_ICON[code];
  const domainColor = MODULE_DOMAIN_VAR[code];
  const percent = questionsTotal > 0 ? (questionsCompleted / questionsTotal) * 100 : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 rounded-[22px] border border-pb-border bg-pb-surface p-4">
      <div className="flex items-start justify-between">
        <span
          className="flex size-9 items-center justify-center rounded-lg text-pb-ink"
          style={{ backgroundColor: domainColor, opacity: 0.9 }}
        >
          <Icon className="size-[18px]" />
        </span>
        <span className="text-[12px] text-pb-muted">
          {questionsCompleted}/{questionsTotal}
        </span>
      </div>

      <div>
        <p className="text-[12px] font-bold text-pb-ink">{code}</p>
        <p className="text-[13px] font-semibold text-pb-ink">{name}</p>
      </div>

      <div className="h-1.5 w-full rounded-full bg-pb-surface-3">
        <div
          className="h-full rounded-full"
          style={{ width: `${percent}%`, backgroundColor: domainColor }}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Topic list
// ---------------------------------------------------------------------------

const STATUS_META: Record<
  StudyPlanTopic['status'],
  { label: string; dotClass: string; textClass: string }
> = {
  'not-started': {
    label: 'Not Started',
    dotClass: 'bg-pb-border-strong',
    textClass: 'text-pb-muted',
  },
  developing: { label: 'Developing', dotClass: 'bg-pb-green-300', textClass: 'text-pb-green-700' },
  strong: { label: 'Strong', dotClass: 'bg-pb-green-500', textClass: 'text-pb-green-700' },
  priority: { label: 'Priority', dotClass: 'bg-pb-red-300', textClass: 'text-pb-red-700' },
};

export interface TopicListProps {
  readonly topics: StudyPlanTopic[];
  /** Module code → display name, for each area's group header (e.g. "M2 · Data Management"). A
   *  code missing here falls back to just the bare code. */
  readonly moduleSummaries?: readonly Pick<StudyPlanModuleSummary, 'code' | 'name'>[];
  /** Starts a Study Area session on the topic — shown in each row's expanded panel when set. */
  readonly onPracticeTopic?: (topicId: string) => void;
}

const TOPCIT_MODULE_CODES: TopcitModuleCode[] = ['M1', 'M2', 'M3', 'M4'];

/** "Show" page-size options for each area group's topic rows — client-side paging, so a large
 *  bank's area never dumps every row into the DOM at once. */
const PAGE_SIZE_OPTIONS = [5, 10, 15, 20] as const;
type TopicPageSize = (typeof PAGE_SIZE_OPTIONS)[number];
const DEFAULT_PAGE_SIZE: TopicPageSize = 5;

interface TopicGroup {
  code: TopcitModuleCode;
  name: string;
  topics: StudyPlanTopic[];
}

/**
 * @description Expandable, per-area topic list: a header with the topic/practiced counts, an
 * M1–M4 filter, a "Show" page-size select (5/10/15/20), and Expand All/Collapse All controls, then
 * one collapsible group per competency area (code + name + topic count) holding that area's topic
 * rows, paged client-side to `pageSize` rows with a "Show more" button for the rest. Each row keeps
 * its own status dot+label, competency bar, and a chevron toggling a small detail panel. All
 * expand/collapse, filter, and paging state is entirely local — there's no per-topic detail content
 * from the backend yet, so
 * the expanded panel is a placeholder, but the interaction itself is fully functional even against
 * empty/placeholder rows.
 * @param props - The topic list (static syllabus names with per-student status/competency),
 * grouped client-side by `moduleCode` — no extra data is fetched to render the groups or filter.
 */
export function TopicList({
  topics,
  moduleSummaries = [],
  onPracticeTopic,
}: TopicListProps): React.JSX.Element {
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [collapsedModules, setCollapsedModules] = useState<TopcitModuleCode[]>([]);
  const [activeFilter, setActiveFilter] = useState<TopcitModuleCode | 'all'>('all');
  const [pageSize, setPageSize] = useState<TopicPageSize>(DEFAULT_PAGE_SIZE);
  const [visibleCounts, setVisibleCounts] = useState<Partial<Record<TopcitModuleCode, number>>>({});

  const practicedCount = topics.filter((topic) => topic.status !== 'not-started').length;

  const groups = useMemo<TopicGroup[]>(() => {
    return TOPCIT_MODULE_CODES.map((code) => ({
      code,
      name: moduleSummaries.find((summary) => summary.code === code)?.name ?? code,
      topics: topics.filter((topic) => topic.moduleCode === code),
    })).filter((group) => group.topics.length > 0);
  }, [topics, moduleSummaries]);

  const visibleGroups = groups.filter(
    (group) => activeFilter === 'all' || activeFilter === group.code,
  );

  function toggleTopic(id: string): void {
    setExpandedIds((previous) =>
      previous.includes(id) ? previous.filter((existing) => existing !== id) : [...previous, id],
    );
  }

  function toggleModule(code: TopcitModuleCode): void {
    setCollapsedModules((previous) =>
      previous.includes(code)
        ? previous.filter((existing) => existing !== code)
        : [...previous, code],
    );
  }

  function expandAll(): void {
    setExpandedIds(topics.map((topic) => topic.id));
    setCollapsedModules([]);
    setVisibleCounts(Object.fromEntries(groups.map((group) => [group.code, group.topics.length])));
  }

  function collapseAll(): void {
    setExpandedIds([]);
    setCollapsedModules(groups.map((group) => group.code));
    setVisibleCounts({});
  }

  function showMore(code: TopcitModuleCode): void {
    setVisibleCounts((previous) => ({
      ...previous,
      [code]: (previous[code] ?? pageSize) + pageSize,
    }));
  }

  function handlePageSizeChange(size: TopicPageSize): void {
    setPageSize(size);
    setVisibleCounts({});
  }

  if (topics.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-pb-border-strong bg-pb-surface px-6 py-10 text-center">
        <p className="text-[13px] font-semibold text-pb-ink">No topics yet</p>
        <p className="text-[12px] text-pb-muted">
          Complete your pretest to generate your study plan.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-pb-ink">
          <span className="font-bold text-pb-ink">{topics.length}</span> topics ·{' '}
          <span className="font-bold text-pb-ink">{practicedCount}</span> practiced
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-full border border-pb-border bg-pb-surface p-1"
            role="group"
            aria-label="Filter by area"
          >
            {(['all', ...groups.map((group) => group.code)] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                aria-pressed={activeFilter === filter}
                onClick={() => setActiveFilter(filter)}
                className={`rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors duration-200 ${
                  activeFilter === filter
                    ? 'bg-pb-surface-3 text-pb-ink'
                    : 'text-pb-muted hover:bg-pb-surface-2'
                }`}
              >
                {filter === 'all' ? 'All' : filter}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 text-[12px] font-semibold text-pb-muted">
            Show
            <select
              value={pageSize}
              onChange={(event) =>
                handlePageSizeChange(Number(event.target.value) as TopicPageSize)
              }
              className="rounded-full border border-pb-border bg-pb-surface px-2 py-1 text-[12px] font-semibold text-pb-ink"
              aria-label="Topics shown per area"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={expandAll}
            className="rounded-full border border-pb-border px-3 py-1.5 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-full border border-pb-border px-3 py-1.5 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2"
          >
            Collapse All
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {visibleGroups.map((group) => {
          const isModuleCollapsed = collapsedModules.includes(group.code);
          const domainColor = MODULE_DOMAIN_VAR[group.code];
          const practicedInGroup = group.topics.filter(
            (topic) => topic.status !== 'not-started',
          ).length;
          const visibleCount = visibleCounts[group.code] ?? pageSize;
          const visibleTopics = group.topics.slice(0, visibleCount);
          const remainingCount = group.topics.length - visibleTopics.length;

          return (
            <div
              key={group.code}
              className="flex flex-col gap-2.5 rounded-[22px] border border-pb-border bg-pb-surface-2 p-3"
            >
              <button
                type="button"
                onClick={() => toggleModule(group.code)}
                aria-expanded={!isModuleCollapsed}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="rounded-full px-2 py-0.5 text-[12px] font-bold text-pb-ink"
                    style={{ backgroundColor: domainColor, opacity: 0.9 }}
                  >
                    {group.code}
                  </span>
                  <p className="truncate text-[13px] font-semibold text-pb-ink">{group.name}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[12px] text-pb-muted">
                    {practicedInGroup}/{group.topics.length} practiced
                  </span>
                  <ChevronDownIcon
                    className={`size-4 shrink-0 text-pb-muted transition-transform duration-200 ${isModuleCollapsed ? '' : 'rotate-180'}`}
                  />
                </div>
              </button>

              {!isModuleCollapsed ? (
                <div className="flex flex-col gap-2.5">
                  {visibleTopics.map((topic) => {
                    const meta = STATUS_META[topic.status];
                    const isExpanded = expandedIds.includes(topic.id);
                    const percent = topic.competencyPercent ?? 0;

                    return (
                      <div
                        key={topic.id}
                        className={`rounded-xl border bg-pb-surface px-4 py-3.5 transition-colors duration-200 ${
                          topic.status === 'priority' ? 'border-pb-red-300' : 'border-pb-border'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTopic(topic.id)}
                          className="flex w-full items-center gap-3 text-left"
                        >
                          <span className={`size-2 shrink-0 rounded-full ${meta.dotClass}`} />

                          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-[13px] font-semibold text-pb-ink">
                                {topic.name}
                              </p>
                              <span className={`text-[12px] font-semibold ${meta.textClass}`}>
                                {meta.label}
                              </span>
                            </div>
                            <div className="h-1 w-24 rounded-full bg-pb-surface-3">
                              <div
                                className="h-full rounded-full bg-pb-green-500"
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>

                          <p className="shrink-0 text-[13px] font-semibold text-pb-ink">
                            {topic.competencyPercent !== null ? `${topic.competencyPercent}%` : '—'}
                          </p>

                          <ChevronDownIcon
                            className={`size-4 shrink-0 text-pb-muted transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>

                        {isExpanded ? (
                          <div className="mt-3 flex items-center justify-between gap-3 border-t border-pb-divider pt-3">
                            <p className="text-[12px] text-pb-muted">
                              {topic.competencyPercent !== null
                                ? `Estimated mastery: ${topic.competencyPercent}%`
                                : "You haven't practiced this topic yet."}
                            </p>
                            {onPracticeTopic ? (
                              <button
                                type="button"
                                onClick={() => onPracticeTopic(topic.id)}
                                className="shrink-0 rounded-full bg-pb-ink px-3 py-1.5 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-ink-hover"
                              >
                                Practice this topic
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}

                  {remainingCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => showMore(group.code)}
                      className="self-start rounded-full border border-pb-border bg-pb-surface px-3 py-1.5 text-[12px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2"
                    >
                      Show {Math.min(pageSize, remainingCount)} more ({remainingCount} left)
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
