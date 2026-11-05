'use client';

import { useQuery } from '@tanstack/react-query';
import type { TopcitModuleCode } from '@topsprep/types';
import {
  TOPCIT_GOAL_LEVEL_LABELS,
  TOPCIT_LEVEL_SCORE_FLOORS,
  topcitLevelForScore,
} from '@topsprep/types';
import {
  KnowledgeMapGraph,
  KnowledgeMapLegend,
  KnowledgeMapSectionPanel,
  KnowledgeMapSubjectList,
  PageHeader,
  PbFileTabs,
  PbGuidedTour,
  PbLevelMeter,
  PbPagination,
  PbScoreTrendChart,
  PbSectionRow,
  PbSegmented,
  PbSelect,
  PbTimelineList,
  PebbleStudentShell,
  StudyProfileRadarCard,
  type PbScoreTrendPoint,
  type PbTimelineEntry,
} from '@topsprep/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { fetchMockExamHistory } from '../../lib/mock-exam-api';
import { fetchKnowledgeMap, fetchStudyProfileRadar } from '../../lib/progress-api';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import {
  singleTopicPracticeConfig,
  writePendingTargetedConfig,
} from '../../lib/targeted-practice-config';

type AnalysisTab = 'trend' | 'map' | 'radar';
type LowerTab = 'by-domain' | 'mock-scores';

const TOPCIT_MODULE_CODES: ReadonlySet<string> = new Set(['M1', 'M2', 'M3', 'M4']);

const ANALYSIS_TABS: Array<{ id: AnalysisTab; label: string }> = [
  { id: 'trend', label: 'Score trend' },
  { id: 'map', label: 'Knowledge map' },
  { id: 'radar', label: 'Study radar' },
];

const LOWER_TABS: Array<{ id: LowerTab; label: string }> = [
  { id: 'by-domain', label: 'By domain' },
  { id: 'mock-scores', label: 'Mock Exam scores' },
];

/** Shared "card with file tabs on top" panel radius (Standards §6.9: top-left radius 0). */
const FILE_TAB_PANEL_CLASS =
  'rounded-tr-[22px] rounded-br-[22px] rounded-bl-[22px] rounded-tl-none border border-pb-border bg-pb-surface p-4 sm:p-6';

/** The Score trend's y-axis is fitted to the scores: rounded out to this step, with at least
 *  `TREND_MIN_SPAN` points between the ends so a flat run doesn't fill the whole height. */
const TREND_Y_STEP = 100;
const TREND_MIN_SPAN = 300;

/** The y-axis range that fits every score with some room above and below, inside 0–1000. */
function trendRange(values: readonly number[]): { yMin: number; yMax: number } {
  if (values.length === 0) return { yMin: 0, yMax: 1000 };
  let yMin = Math.floor((Math.min(...values) - TREND_Y_STEP / 2) / TREND_Y_STEP) * TREND_Y_STEP;
  let yMax = Math.ceil((Math.max(...values) + TREND_Y_STEP / 2) / TREND_Y_STEP) * TREND_Y_STEP;
  if (yMax - yMin < TREND_MIN_SPAN) {
    const middle = (yMin + yMax) / 2;
    yMin = middle - TREND_MIN_SPAN / 2;
    yMax = middle + TREND_MIN_SPAN / 2;
  }
  // Slide the window back inside 0–1000 rather than squashing it.
  if (yMin < 0) [yMin, yMax] = [0, yMax - yMin];
  if (yMax > 1000) [yMin, yMax] = [yMin - (yMax - 1000), 1000];
  return { yMin, yMax };
}

const MOCK_SCORES_PAGE_SIZE = 3;

const SCORE_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const SCORE_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

const UPDATED_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const UPDATED_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
});

function Stat({ value, label }: { value: string; label: string }): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-2xl border border-pb-border bg-pb-surface px-4 py-3">
      <p className="truncate text-xl font-bold text-pb-ink tabular-nums">{value}</p>
      <p className="truncate text-xs text-pb-muted">{label}</p>
    </div>
  );
}

function SkeletonBlock({ className }: { className: string }): React.JSX.Element {
  return <div className={`animate-pulse rounded-2xl bg-pb-surface-3 ${className}`} />;
}

function ErrorNote({ onRetry }: { onRetry: () => void }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-pb-border-strong bg-pb-surface px-6 py-10 text-center">
      <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load your progress</p>
      <button
        type="button"
        onClick={onRetry}
        className="text-xs font-semibold text-pb-green-700 hover:opacity-75"
      >
        Try again
      </button>
    </div>
  );
}

/**
 * Progress — the student's own Knowledge Map and Study Profile Radar (SRS UC-4.2/4.3), compared
 * only with their own goal and history (design rule #1). The map shows every subject and section
 * ringed by mastery; picking a section opens its topics with a shortcut into a Study Area
 * session. The radar overlays the current subject profile on the baseline or last week.
 */
function ProgressContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shellProps = useStudentShellProps('progress');

  // `?focus=M2` (from the dashboard's TOPCIT Profile) should land on Knowledge map, not the
  // default Score trend tab, since the focus state only means anything on that tab.
  const focusParam = searchParams.get('focus');
  const hasFocus = Boolean(focusParam && TOPCIT_MODULE_CODES.has(focusParam));

  // Plain local state, not synced back to the URL on every click — same pattern as the
  // Dashboard's left/right tabs. These used to round-trip through `router.replace` on every tab
  // switch, which goes through the Next.js router on each click instead of a synchronous state
  // update, visibly delaying the tab switch — only the *initial* tab still reads `?tab`/`?lower`
  // (and `?focus`), as a one-time deep-link entry point.
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'radar' || tabParam === 'map' || tabParam === 'trend') return tabParam;
    return hasFocus ? 'map' : 'trend';
  });
  const [lowerTab, setLowerTab] = useState<LowerTab>(() =>
    searchParams.get('lower') === 'mock-scores' ? 'mock-scores' : 'by-domain',
  );

  const [tourOpen, setTourOpen] = useState(false);
  const [scoreSort, setScoreSort] = useState<'desc' | 'asc'>('desc');
  const [scorePage, setScorePage] = useState(1);

  const historyQuery = useQuery({
    queryKey: ['progress', 'mock-exam-history'],
    queryFn: ({ signal }) => fetchMockExamHistory(signal),
  });
  const history = useMemo(() => historyQuery.data?.history ?? [], [historyQuery.data]);
  const latest = historyQuery.data?.latest ?? null;
  const biggestGainTopic = historyQuery.data?.biggestGainTopic ?? null;
  const bySectionChange = historyQuery.data?.bySectionChange ?? {};

  const newestAttemptId = history[0]?.attemptId;
  const oldestAttemptId = history[history.length - 1]?.attemptId;
  const sortedScores = useMemo(
    () => (scoreSort === 'desc' ? history : [...history].reverse()),
    [history, scoreSort],
  );
  const scoreEntries: PbTimelineEntry[] = sortedScores
    .slice((scorePage - 1) * MOCK_SCORES_PAGE_SIZE, scorePage * MOCK_SCORES_PAGE_SIZE)
    .map((entry) => {
      const attemptNumber = history.length - history.indexOf(entry);
      const submitted = new Date(entry.submittedAt);
      return {
        id: entry.attemptId,
        dateLabel: SCORE_DATE_FORMATTER.format(submitted),
        timeLabel: SCORE_TIME_FORMATTER.format(submitted),
        title: `Mock Session #${attemptNumber}`,
        isNewest: entry.attemptId === newestAttemptId,
        meta: `${entry.projectedScore} / 1000 · ${entry.readinessLabel}`,
        result:
          entry.changeFromPrevious === null ? (
            entry.attemptId === oldestAttemptId ? (
              'First attempt'
            ) : null
          ) : (
            <span
              className={entry.changeFromPrevious >= 0 ? 'text-pb-green-700' : 'text-pb-red-600'}
            >
              {entry.changeFromPrevious >= 0 ? '↑' : '↓'} {Math.abs(entry.changeFromPrevious)}
            </span>
          ),
        onClick: () => router.push(`/sessions/${entry.attemptId}/results`),
      };
    });

  const mapQuery = useQuery({
    queryKey: ['progress', 'knowledge-map'],
    queryFn: ({ signal }) => fetchKnowledgeMap(signal),
  });
  const radarQuery = useQuery({
    queryKey: ['progress', 'radar'],
    queryFn: ({ signal }) => fetchStudyProfileRadar(signal),
  });

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [focusedAreaCode, setFocusedAreaCode] = useState<TopcitModuleCode | null>(
    hasFocus ? (focusParam as TopcitModuleCode) : null,
  );
  const closePanel = useCallback(() => setSelectedSectionId(null), []);

  const map = mapQuery.data;
  const selectedArea =
    map?.areas.find((area) => area.sections.some((section) => section.id === selectedSectionId)) ??
    null;
  const selectedSection =
    selectedArea?.sections.find((section) => section.id === selectedSectionId) ?? null;

  const [byDomainCode, setByDomainCode] = useState<TopcitModuleCode | null>(null);
  const selectedByDomainCode: TopcitModuleCode = byDomainCode ?? focusedAreaCode ?? 'M1';
  const byDomainArea = map?.areas.find((area) => area.code === selectedByDomainCode) ?? null;
  const previousMockAttempt = history[1];
  const previousMockAttemptNumber = previousMockAttempt
    ? history.length - history.indexOf(previousMockAttempt)
    : null;

  const practiceTopic = (domainCode: string, topicId: string): void => {
    writePendingTargetedConfig(singleTopicPracticeConfig(domainCode, topicId));
    router.push('/practice/targeted');
  };

  const currentLevel = latest ? topcitLevelForScore(latest.estimatedScore) : 1;
  const nextLevelFloor = TOPCIT_LEVEL_SCORE_FLOORS[currentLevel];
  const pointsToNextLevel =
    latest && nextLevelFloor !== undefined ? nextLevelFloor - latest.estimatedScore : null;

  const bestScore =
    history.length > 0 ? Math.max(...history.map((entry) => entry.projectedScore)) : 0;
  // Ties go to the most recent attempt, so only one point ever carries the "Best" tag.
  const bestAttemptId = history.find((entry) => entry.projectedScore === bestScore)?.attemptId;
  const trendPoints: PbScoreTrendPoint[] = [...history].reverse().map((entry) => {
    const attemptNumber = history.length - history.indexOf(entry);
    return {
      id: entry.attemptId,
      label: `Mock Session #${attemptNumber}`,
      dateLabel: SCORE_DATE_FORMATTER.format(new Date(entry.submittedAt)),
      value: entry.projectedScore,
      changeFromPrevious: entry.changeFromPrevious,
      isBest: entry.attemptId === bestAttemptId,
      onClick: () => router.push(`/sessions/${entry.attemptId}/results`),
    };
  });
  const { yMin: trendYMin, yMax: trendYMax } = trendRange(trendPoints.map((point) => point.value));
  const trendLevelBand = {
    label: `Level ${currentLevel}`,
    low: TOPCIT_LEVEL_SCORE_FLOORS[currentLevel - 1] ?? trendYMin,
    high: (TOPCIT_LEVEL_SCORE_FLOORS[currentLevel] ?? trendYMax + 1) - 1,
  };

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <main className="flex min-w-0 flex-1 flex-col gap-5">
        <PageHeader title="Progress" subtitle="Measured against your previous performance." />

        <section
          id="g-head"
          className="rounded-2xl border border-pb-green-200 bg-pb-green-50 p-4 sm:p-6"
        >
          {historyQuery.isPending ? (
            <SkeletonBlock className="h-[220px] w-full" />
          ) : historyQuery.isError ? (
            <ErrorNote onRetry={() => void historyQuery.refetch()} />
          ) : !latest ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <p className="text-sm font-semibold text-pb-ink">
                Take your first Mock Exam to see your estimated score
              </p>
              <button
                type="button"
                onClick={() => router.push('/practice/mock-exam')}
                className="pb-link text-[12px] font-semibold text-pb-green-700"
              >
                Go to Mock Exam
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.16em] text-pb-green-700 uppercase">
                    Your estimated TOPCIT score
                  </p>
                  <p className="mt-1 text-[32px] font-bold text-pb-ink tabular-nums">
                    {latest.estimatedScore}
                    <span className="text-[16px] font-semibold text-pb-muted"> / 1000</span>
                  </p>
                  <p className="text-[12px] text-pb-muted">
                    Range: {latest.rangeLow}–{latest.rangeHigh}
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-pb-green-100 px-[10px] py-1 text-[11px] font-semibold text-pb-green-700">
                  {latest.changeFromPrevious >= 0 ? '↑' : '↓'} {Math.abs(latest.changeFromPrevious)}{' '}
                  vs last attempt
                </span>
              </div>

              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-pb-green-700 uppercase">
                    Level progress
                  </p>
                  <p className="text-[12px] font-semibold text-pb-ink">
                    {pointsToNextLevel !== null
                      ? `${pointsToNextLevel} pts to Level ${currentLevel + 1}`
                      : TOPCIT_GOAL_LEVEL_LABELS[
                          currentLevel as keyof typeof TOPCIT_GOAL_LEVEL_LABELS
                        ]}
                  </p>
                </div>
                <PbLevelMeter
                  className="mt-2"
                  score={latest.estimatedScore}
                  rangeLow={latest.rangeLow}
                  rangeHigh={latest.rangeHigh}
                />
              </div>

              {biggestGainTopic ? (
                <div className="mt-6">
                  <p className="mb-2 text-[11px] font-bold tracking-[0.16em] text-pb-green-700 uppercase">
                    Biggest gain
                  </p>
                  <PbSectionRow
                    domainCode={biggestGainTopic.domainCode}
                    sectionNumber={biggestGainTopic.sectionNumber}
                    title={biggestGainTopic.title}
                    subline={biggestGainTopic.subline}
                    statusLabel={`${biggestGainTopic.masteryPercent}% mastery`}
                    onClick={() =>
                      practiceTopic(biggestGainTopic.domainCode, biggestGainTopic.topicId)
                    }
                  />
                </div>
              ) : null}
            </>
          )}
        </section>

        {/* Analysis card (SCREEN_SPECS §S13): Score trend / Knowledge map / Study radar. */}
        <div id="g-trend">
          <PbFileTabs
            aria-label="Progress analysis"
            items={ANALYSIS_TABS}
            activeId={analysisTab}
            onChange={(id) => setAnalysisTab(id as AnalysisTab)}
          />

          {analysisTab === 'trend' ? (
            <div
              key="trend"
              className={`${FILE_TAB_PANEL_CLASS} motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              <p className="mb-4 text-sm font-bold text-pb-ink">Score trend</p>
              <PbScoreTrendChart
                points={trendPoints}
                yMin={trendYMin}
                yMax={trendYMax}
                levelBand={trendLevelBand}
              />
            </div>
          ) : analysisTab === 'map' ? (
            <div
              key="map"
              className={`${FILE_TAB_PANEL_CLASS} flex flex-col gap-5 motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              {mapQuery.isPending ? (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((index) => (
                      <SkeletonBlock key={index} className="h-[68px]" />
                    ))}
                  </div>
                  <SkeletonBlock className="mx-auto aspect-square w-full max-w-[640px]" />
                </>
              ) : mapQuery.isError || !map ? (
                <ErrorNote onRetry={() => void mapQuery.refetch()} />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Stat
                      value={map.overallPercent === null ? '—' : `${map.overallPercent}%`}
                      label="Overall mastery"
                    />
                    <Stat
                      value={`${map.practicedTopicCount} / ${map.totalTopicCount}`}
                      label="Topics practiced"
                    />
                    <Stat value={`${map.targetPercent}%`} label="Your goal per topic" />
                    <Stat
                      value={
                        map.lastUpdatedAt
                          ? UPDATED_DATE_FORMATTER.format(new Date(map.lastUpdatedAt))
                          : 'Not yet'
                      }
                      label={
                        map.lastUpdatedAt
                          ? `Last updated · ${UPDATED_TIME_FORMATTER.format(new Date(map.lastUpdatedAt))}`
                          : 'Last updated'
                      }
                    />
                  </div>

                  <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
                    <div className="flex min-w-0 flex-col gap-4">
                      <section className="rounded-2xl border border-pb-border bg-pb-surface p-3 sm:p-6">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
                          <p className="text-xs text-pb-muted">
                            {focusedAreaCode
                              ? `Showing ${focusedAreaCode} — tap it again to show all subjects.`
                              : 'Tap a subject to focus it, or a section to see its topics.'}
                          </p>
                          {focusedAreaCode ? (
                            <button
                              type="button"
                              onClick={() => setFocusedAreaCode(null)}
                              className="text-xs font-semibold text-pb-green-700 hover:opacity-75"
                            >
                              Show all
                            </button>
                          ) : null}
                        </div>
                        <KnowledgeMapGraph
                          overview={map}
                          selectedSectionId={selectedSectionId}
                          onSelectSection={setSelectedSectionId}
                          focusedAreaCode={focusedAreaCode}
                          onFocusArea={setFocusedAreaCode}
                        />
                        <div className="mt-3 px-1">
                          <KnowledgeMapLegend targetPercent={map.targetPercent} />
                        </div>
                      </section>

                      <section className="flex flex-col gap-3">
                        <p className="text-sm font-bold text-pb-ink">All subjects</p>
                        <KnowledgeMapSubjectList
                          areas={map.areas}
                          targetPercent={map.targetPercent}
                          selectedSectionId={selectedSectionId}
                          onSelectSection={setSelectedSectionId}
                        />
                      </section>
                    </div>

                    <KnowledgeMapSectionPanel
                      section={selectedSection}
                      area={selectedArea}
                      targetPercent={map.targetPercent}
                      onClose={closePanel}
                      onPracticeTopic={(topicId) =>
                        practiceTopic(selectedArea?.code ?? byDomainArea?.code ?? 'M1', topicId)
                      }
                    />
                  </div>
                </>
              )}
            </div>
          ) : (
            <div
              key="radar"
              className={`${FILE_TAB_PANEL_CLASS} motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              {radarQuery.isPending ? (
                <SkeletonBlock className="h-[420px] w-full" />
              ) : radarQuery.isError || !radarQuery.data ? (
                <ErrorNote onRetry={() => void radarQuery.refetch()} />
              ) : (
                <StudyProfileRadarCard
                  radar={radarQuery.data}
                  onStartPractice={() => router.push('/practice/zen')}
                />
              )}
            </div>
          )}
        </div>

        {/* Lower card (SCREEN_SPECS §S13): By domain / Mock Exam scores. */}
        <div id="g-lower">
          <PbFileTabs
            aria-label="Progress breakdown"
            items={LOWER_TABS}
            activeId={lowerTab}
            onChange={(id) => setLowerTab(id as LowerTab)}
          />

          {lowerTab === 'by-domain' ? (
            <div
              key="by-domain"
              className={`${FILE_TAB_PANEL_CLASS} flex flex-col gap-4 motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <PbSelect
                  aria-label="Domain"
                  value={selectedByDomainCode}
                  onChange={(value) => setByDomainCode(value as TopcitModuleCode)}
                  options={
                    map?.areas.map((area) => ({
                      value: area.code,
                      label: `${area.code} — ${area.name}`,
                    })) ?? [{ value: selectedByDomainCode, label: selectedByDomainCode }]
                  }
                  size={38}
                />
                {previousMockAttemptNumber !== null ? (
                  <p className="text-[11px] text-pb-muted">
                    vs. Mock Session #{previousMockAttemptNumber}
                  </p>
                ) : null}
              </div>

              {mapQuery.isPending ? (
                <SkeletonBlock className="h-[220px] w-full" />
              ) : mapQuery.isError || !byDomainArea ? (
                <ErrorNote onRetry={() => void mapQuery.refetch()} />
              ) : (
                <div className="flex flex-col gap-2">
                  {byDomainArea.sections.map((section) => {
                    const change = bySectionChange[section.id] ?? 0;
                    return (
                      <div
                        key={section.id}
                        className="flex items-center gap-3 rounded-xl border border-pb-border bg-pb-surface-2 px-3.5 py-2.5"
                      >
                        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-pb-ink">
                          {section.name}
                        </span>
                        <span className="shrink-0 text-[12px] font-bold text-pb-ink tabular-nums">
                          {section.masteryPercent === null ? '—' : `${section.masteryPercent}%`}
                        </span>
                        <span
                          className={`w-12 shrink-0 text-right text-[11px] font-semibold tabular-nums ${
                            change >= 0 ? 'text-pb-green-700' : 'text-pb-red-600'
                          }`}
                        >
                          {change >= 0 ? '↑' : '↓'} {Math.abs(change)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              key="mock-scores"
              className={`${FILE_TAB_PANEL_CLASS} flex flex-col gap-4 motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-bold text-pb-ink">Mock Exam scores</p>
                <PbSegmented
                  aria-label="Sort by date"
                  options={[
                    { id: 'desc', label: 'Newest first' },
                    { id: 'asc', label: 'Oldest first' },
                  ]}
                  activeId={scoreSort}
                  onChange={(id) => {
                    setScoreSort(id as 'desc' | 'asc');
                    setScorePage(1);
                  }}
                />
              </div>
              {historyQuery.isPending ? (
                <SkeletonBlock className="h-[180px] w-full" />
              ) : historyQuery.isError ? (
                <ErrorNote onRetry={() => void historyQuery.refetch()} />
              ) : history.length === 0 ? (
                <p className="py-6 text-center text-sm text-pb-muted">No Mock Exam attempts yet.</p>
              ) : (
                <>
                  <PbTimelineList aria-label="Mock Exam scores" entries={scoreEntries} />
                  <PbPagination
                    className="mt-4"
                    page={scorePage}
                    pageSize={MOCK_SCORES_PAGE_SIZE}
                    totalItems={history.length}
                    onPageChange={setScorePage}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </main>

      <PbGuidedTour
        steps={GUIDED_TOURS.progress}
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </PebbleStudentShell>
  );
}

export default function ProgressPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <ProgressContent />
    </Suspense>
  );
}
