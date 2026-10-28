'use client';

import {
  MIN_STUDENTS_FOR_COHORT_STATS,
  type StudentMasteryModule,
  type StudentMasteryOverview,
  type StudentMasteryTopic,
} from '@topsprep/types';
import { DashboardCard, DashboardEmptyState, DashboardSkeleton } from '@topsprep/ui';
import { useState } from 'react';
import { FALLBACK_MODULE_CODES, MASTERY_HIGHLIGHT_COUNT } from '../../constants/dashboard.constant';
import { DashboardSectionError } from './DashboardSectionError';
import { MasteryBandBar, MasteryBandLegend } from './MasteryBandBar';
import { pickHighlights, rankByWeakness, toShares, type RankedTopic } from './mastery-view.util';

/** `'all'` is the summary view; otherwise a module code such as `M2`. */
type MasteryFilter = 'all' | string;

const plural = (count: number, word: string): string =>
  `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

export interface StudentMasteryCardProps {
  mastery: StudentMasteryOverview | null;
  isLoading: boolean;
  /** True when the overview request failed. */
  hasError: boolean;
  onRetry: () => void;
}

/**
 * @description Where students are weak and strong, across everyone (never per student). The
 * default "All modules" view shows one Weak / Building / Strong bar per module plus the topics
 * most students struggle with and are strongest in. Picking M1–M4 lists that module's topics,
 * most-weak first, with each topic's question count so thin content stands out. Splits stay
 * hidden until `MIN_STUDENTS_FOR_COHORT_STATS` students are behind them.
 *
 * Fallbacks: skeleton while loading, "Couldn't load" with Try again on a failed request or a
 * malformed payload, and an empty state when no student has practiced yet.
 * @param props - The cohort mastery data, request state, and the retry handler.
 */
export function StudentMasteryCard({
  mastery,
  isLoading,
  hasError,
  onRetry,
}: StudentMasteryCardProps): React.JSX.Element {
  const [filter, setFilter] = useState<MasteryFilter>('all');

  const modules = mastery?.modules ?? [];
  const moduleCodes =
    modules.length > 0 ? modules.map((module) => module.code) : FALLBACK_MODULE_CODES;
  const selectedModule = modules.find((module) => module.code === filter) ?? null;
  const ready = !isLoading && !hasError && mastery !== null;

  const subtitle =
    ready && mastery.totalStudents > 0
      ? `Across ${plural(mastery.totalStudents, 'student')} with practice data. A split shows once ${MIN_STUDENTS_FOR_COHORT_STATS}+ students have practiced it.`
      : 'Where students are weak and strong, across everyone.';

  return (
    <DashboardCard
      title="Student strengths & weaknesses"
      subtitle={subtitle}
      headerContent={
        <ModuleFilter
          codes={moduleCodes}
          modules={modules}
          value={filter}
          onChange={setFilter}
          disabled={!ready || mastery.totalStudents === 0}
        />
      }
    >
      {isLoading ? <DashboardSkeleton minHeight={300} /> : null}

      {!isLoading && (hasError || mastery === null) ? (
        <DashboardSectionError
          what="student strengths and weaknesses"
          onRetry={onRetry}
          minHeight={300}
        />
      ) : null}

      {ready && mastery.totalStudents === 0 ? (
        <DashboardEmptyState
          message="No practice data yet. Strengths and weaknesses appear once students answer practice questions."
          minHeight={300}
        />
      ) : null}

      {ready && mastery.totalStudents > 0 ? (
        <div className="flex flex-col gap-6">
          {filter === 'all' || !selectedModule ? (
            <AllModulesView mastery={mastery} onPickModule={setFilter} />
          ) : (
            <ModuleView
              module={selectedModule}
              topics={mastery.topics.filter((topic) => topic.moduleCode === selectedModule.code)}
            />
          )}
          <div className="border-t border-pb-divider pt-4">
            <MasteryBandLegend />
          </div>
        </div>
      ) : null}
    </DashboardCard>
  );
}

interface ModuleFilterProps {
  codes: string[];
  modules: StudentMasteryModule[];
  value: MasteryFilter;
  onChange: (value: MasteryFilter) => void;
  disabled: boolean;
}

/** "All modules · M1 · M2 · M3 · M4" pills. Wraps on narrow screens; each pill is 36px tall. */
function ModuleFilter({
  codes,
  modules,
  value,
  onChange,
  disabled,
}: ModuleFilterProps): React.JSX.Element {
  const options = [{ id: 'all', label: 'All modules', title: 'All modules' }].concat(
    codes.map((code) => ({
      id: code,
      label: code,
      title: modules.find((module) => module.code === code)?.name ?? code,
    })),
  );

  return (
    <div role="group" aria-label="Filter by module" className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={active}
            title={option.title}
            disabled={disabled}
            className={`pb-hit h-9 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color] duration-200 disabled:pointer-events-none disabled:opacity-40 ${
              active
                ? 'border-pb-ink bg-pb-ink text-pb-surface'
                : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

interface AllModulesViewProps {
  mastery: StudentMasteryOverview;
  onPickModule: (code: string) => void;
}

/**
 * @description Default summary: a bar per module (clickable, opens that module) beside the
 * weakest and strongest topics overall. Stacks into one column below `lg`.
 */
function AllModulesView({ mastery, onPickModule }: AllModulesViewProps): React.JSX.Element {
  const { weakest, strongest } = pickHighlights(mastery.topics, MASTERY_HIGHLIGHT_COUNT);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-labelledby="mastery-by-module" className="flex min-w-0 flex-col gap-3">
        <h3 id="mastery-by-module" className="text-[13px] font-bold">
          By module
        </h3>
        <ul className="flex flex-col gap-1">
          {mastery.modules.map((module) => {
            const shares = module.bands ? toShares(module.bands) : null;
            return (
              <li key={module.code}>
                <button
                  type="button"
                  onClick={() => onPickModule(module.code)}
                  aria-label={`Show ${module.code} ${module.name} topics`}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl px-3 py-3 text-left transition-colors duration-200 hover:bg-pb-surface-2 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_7rem]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 min-w-8 shrink-0 items-center justify-center rounded-full bg-pb-surface-3 px-2 text-[11px] font-bold">
                      {module.code}
                    </span>
                    <span className="text-[13px] leading-snug font-semibold">{module.name}</span>
                  </span>
                  <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                    <MasteryBandBar shares={shares} label={`${module.code} ${module.name}`} />
                  </span>
                  <span className="text-right text-xs text-pb-muted sm:col-start-3 sm:row-start-1">
                    {shares ? (
                      <>
                        <span className="font-bold text-pb-ink tabular-nums">{shares.weak}%</span>{' '}
                        weak
                      </>
                    ) : (
                      'Not enough data'
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="px-3 text-[11px] text-pb-muted">Select a module to see each of its topics.</p>
      </section>

      <div className="flex min-w-0 flex-col gap-6">
        <TopicHighlightList
          id="mastery-weakest"
          title="Most students struggle with"
          entries={weakest}
          band="weak"
        />
        <TopicHighlightList
          id="mastery-strongest"
          title="Strongest topics"
          entries={strongest}
          band="strong"
        />
      </div>
    </div>
  );
}

interface TopicHighlightListProps {
  id: string;
  title: string;
  entries: RankedTopic[];
  band: 'weak' | 'strong';
}

/** One of the two highlight lists, with a quiet note when no topic qualifies yet. */
function TopicHighlightList({
  id,
  title,
  entries,
  band,
}: TopicHighlightListProps): React.JSX.Element {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-[13px] font-bold">
        {title}
      </h3>
      {entries.length === 0 ? (
        <p className="text-xs leading-relaxed text-pb-muted">
          No topic has {MIN_STUDENTS_FOR_COHORT_STATS}+ students with{' '}
          {band === 'weak' ? 'weak' : 'strong'} results yet.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {entries.map(({ topic, shares }) => (
            <li key={topic.id} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[13px] font-semibold" title={topic.name}>
                  {topic.name}
                </span>
                <span className="shrink-0 text-xs text-pb-muted">
                  <span className="font-bold text-pb-ink tabular-nums">
                    {band === 'weak' ? shares.weak : shares.strong}%
                  </span>{' '}
                  {band}
                </span>
              </div>
              <MasteryBandBar shares={shares} label={topic.name} size="sm" />
              <span className="text-[11px] text-pb-muted">
                {topic.moduleCode} · {topic.code} · {plural(shares.total, 'student')}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

interface ModuleViewProps {
  module: StudentMasteryModule;
  topics: StudentMasteryTopic[];
}

/**
 * @description One module's topics: ones with a visible split first (most-weak first), then the
 * rest in syllabus order marked "not enough data". Each row shows the topic's question count, so a
 * weak topic with few questions points at what to write next.
 */
function ModuleView({ module, topics }: ModuleViewProps): React.JSX.Element {
  const ranked = rankByWeakness(topics);
  const rankedIds = new Set(ranked.map((entry) => entry.topic.id));
  const waiting = topics.filter((topic) => !rankedIds.has(topic.id));
  const moduleShares = module.bands ? toShares(module.bands) : null;

  if (topics.length === 0) {
    return (
      <DashboardEmptyState
        message={`${module.code} has no topics in the syllabus yet.`}
        minHeight={200}
      />
    );
  }

  return (
    <section aria-labelledby="mastery-module-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id="mastery-module-title" className="text-[13px] font-bold">
          {module.code} · {module.name}
        </h3>
        <p className="text-xs text-pb-muted">
          {moduleShares
            ? `${plural(module.studentCount, 'student')} · ${moduleShares.weak}% weak, ${moduleShares.strong}% strong overall`
            : `${plural(module.studentCount, 'student')} so far · not enough data for a module split`}
        </p>
      </div>

      {ranked.length === 0 ? (
        <p className="rounded-2xl border border-pb-border px-4 py-3 text-xs leading-relaxed text-pb-muted">
          No topic in {module.code} has {MIN_STUDENTS_FOR_COHORT_STATS}+ students yet. Topics appear
          here with their split as more students practice.
        </p>
      ) : null}

      {/* Scrolls inside the card (like Content Distribution) so a long module doesn't push the
          rest of the dashboard down. Focusable so keyboard users can scroll it too. */}
      <ul
        tabIndex={0}
        aria-label={`${module.code} topics, weakest first`}
        className="flex max-h-[360px] flex-col divide-y divide-pb-divider overflow-y-auto overscroll-contain rounded-xl pr-2 [scrollbar-gutter:stable] lg:max-h-[420px]"
      >
        {[
          ...ranked.map((entry) => ({ topic: entry.topic, shares: entry.shares })),
          ...waiting.map((topic) => ({ topic, shares: null })),
        ].map(({ topic, shares }) => (
          <li
            key={topic.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_7.5rem]"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[13px] font-semibold" title={topic.name}>
                {topic.name}
              </span>
              <span className="text-[11px] text-pb-muted">
                {topic.code} · {plural(topic.itemCount, 'question')}
              </span>
            </div>
            <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
              <MasteryBandBar shares={shares} label={topic.name} />
            </div>
            <div className="text-right text-xs text-pb-muted sm:col-start-3 sm:row-start-1">
              {shares ? (
                <>
                  <span className="font-bold text-pb-ink tabular-nums">{shares.weak}%</span> weak
                  <span className="block text-[11px]">{plural(shares.total, 'student')}</span>
                </>
              ) : (
                <>
                  Not enough data
                  <span className="block text-[11px]">
                    {topic.studentCount > 0
                      ? plural(topic.studentCount, 'student')
                      : 'No practice yet'}
                  </span>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
