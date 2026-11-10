'use client';

import { useQuery } from '@tanstack/react-query';
import type { TopcitModuleCode } from '@topsprep/types';
import {
  TOPCIT_GOAL_LEVEL_LABELS,
  TOPCIT_LEVEL_SCORE_FLOORS,
  topcitLevelForScore,
} from '@topsprep/types';
import {
  ChevronDownIcon,
  KnowledgeMapGraph,
  KnowledgeMapLegend,
  KnowledgeMapSectionPanel,
  MockExamIcon,
  PageHeader,
  PbButton,
  PbFileTabs,
  PbGuidedTour,
  PbLevelMeter,
  PbPagination,
  PbScoreTrendChart,
  PbSectionRow,
  PbSegmented,
  PbTimelineList,
  PebbleStudentShell,
  PlayIcon,
  StudyProfileRadarCard,
  useClickOutside,
  type PbScoreTrendPoint,
  type PbTimelineEntry,
} from '@topsprep/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useRef, useState } from 'react';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { useGuidedTour } from '../../lib/hooks/use-guided-tour';
import { useMockExamEligibility } from '../../lib/hooks/use-mock-exam-eligibility';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { fetchMockExamHistory } from '../../lib/mock-exam-api';
import { fetchKnowledgeMap, fetchStudyProfileRadar } from '../../lib/progress-api';
import {
  singleTopicPracticeConfig,
  writePendingTargetedConfig,
} from '../../lib/targeted-practice-config';

/** Same `/practice/setup?…` query builder the Library's own "Practice" buttons use
 *  (`toQuery`/`handlePracticeSection` in `app/library/page.tsx`). */
function toQuery(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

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
/** Empty state (no Mock Exam attempts yet): scope the axis down to 300 instead of the full
 *  0–1000 range, so the resting-at-zero trend line isn't dwarfed by empty headroom. */
const TREND_EMPTY_Y_MAX = 300;

function trendRange(values: readonly number[]): { yMin: number; yMax: number } {
  if (values.length === 0) return { yMin: 0, yMax: TREND_EMPTY_Y_MAX };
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
  const { data: mockExamEligibility } = useMockExamEligibility();
  const mockExamCoolingDown = mockExamEligibility?.availability === 'cooldown';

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

  const [tourOpen, setTourOpen] = useGuidedTour('progress', shellProps.identity.email);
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
  const roughPracticeProgress = historyQuery.data?.roughPracticeProgress ?? 0;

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
        title: `Mock Exam #${attemptNumber}`,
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

  const map = mapQuery.data;
  const selectedArea =
    map?.areas.find((area) => area.sections.some((section) => section.id === selectedSectionId)) ??
    null;
  const selectedSection =
    selectedArea?.sections.find((section) => section.id === selectedSectionId) ?? null;

  const [byDomainCode, setByDomainCode] = useState<TopcitModuleCode | null>(null);
  const selectedByDomainCode: TopcitModuleCode = byDomainCode ?? focusedAreaCode ?? 'M1';
  const byDomainArea = map?.areas.find((area) => area.code === selectedByDomainCode) ?? null;
  const [domainMenuOpen, setDomainMenuOpen] = useState(false);
  const domainMenuRef = useRef<HTMLDivElement>(null);
  useClickOutside(domainMenuRef, () => setDomainMenuOpen(false), domainMenuOpen);
  const latestMockAttempt = history[0];
  const latestMockAttemptNumber =
    latestMockAttempt && history[1] ? history.length - history.indexOf(latestMockAttempt) : null;

  const practiceTopic = (domainCode: string, topicId: string): void => {
    writePendingTargetedConfig(singleTopicPracticeConfig(domainCode, topicId));
    router.push('/practice/targeted');
  };

  // Same shape as the Library's own Section "Practice" (`handlePracticeSection` in
  // `app/library/page.tsx`): every topic in the section pre-selected, no type filter.
  function handlePracticeSection(sectionId: string): void {
    if (!selectedArea) return;
    const section = selectedArea.sections.find((candidate) => candidate.id === sectionId);
    if (!section) return;
    const subtopicIds = section.topics.map((topic) => topic.id).join(',');
    router.push(
      `/practice/setup?${toQuery({
        domain: selectedArea.code,
        section: sectionId,
        subtopics: subtopicIds,
        type: 'all',
      })}`,
    );
  }

  const currentLevel = latest ? topcitLevelForScore(latest.estimatedScore) : 1;
  const nextLevelFloor = TOPCIT_LEVEL_SCORE_FLOORS[currentLevel];
  const pointsToNextLevel =
    nextLevelFloor !== undefined ? nextLevelFloor - (latest?.estimatedScore ?? 0) : null;

  const bestScore =
    history.length > 0 ? Math.max(...history.map((entry) => entry.projectedScore)) : 0;
  // Ties go to the most recent attempt, so only one point ever carries the "Best" tag.
  const bestAttemptId = history.find((entry) => entry.projectedScore === bestScore)?.attemptId;
  const trendPoints: PbScoreTrendPoint[] = [...history].reverse().map((entry) => {
    const attemptNumber = history.length - history.indexOf(entry);
    return {
      id: entry.attemptId,
      label: `Mock Exam #${attemptNumber}`,
      dateLabel: SCORE_DATE_FORMATTER.format(new Date(entry.submittedAt)),
      value: entry.projectedScore,
      changeFromPrevious: entry.changeFromPrevious,
      isBest: entry.attemptId === bestAttemptId,
      onClick: () => router.push(`/sessions/${entry.attemptId}/results`),
    };
  });
  const { yMin: trendYMin, yMax: trendYMax } = trendRange(trendPoints.map((point) => point.value));
  // Empty state (no Mock Exam attempts yet): draw a flat trend line resting at 0 rather than
  // leaving the chart blank — two endpoints are enough for `PbScoreTrendChart` to plot the line.
  const trendDisplayPoints: PbScoreTrendPoint[] =
    trendPoints.length > 0
      ? trendPoints
      : [
          {
            id: 'empty-start',
            label: '',
            dateLabel: '',
            value: 0,
            changeFromPrevious: null,
          },
          {
            id: 'empty-end',
            label: '',
            dateLabel: '',
            value: 0,
            changeFromPrevious: null,
          },
        ];
  // Every level floor the visible range crosses (not just the student's current level) — each
  // becomes its own thin partition + label on the chart.
  const trendLevelBoundaries = TOPCIT_LEVEL_SCORE_FLOORS.map((floor, index) => ({
    label: `Level ${index + 1}`,
    at: floor,
  }));

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <main className="flex min-w-0 flex-1 flex-col gap-5">
        <PageHeader title="Progress" subtitle="Measured against your previous performance." />

        <section
          id="g-head"
          className="rounded-2xl border border-pb-ink bg-pb-green-50 p-4 px-6 sm:p-6 sm:px-9"
        >
          {historyQuery.isPending ? (
            <SkeletonBlock className="h-[220px] w-full" />
          ) : historyQuery.isError ? (
            <ErrorNote onRetry={() => void historyQuery.refetch()} />
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.16em] text-pb-green-700 uppercase">
                    Your estimated TOPCIT score
                  </p>
                  <p className="mt-1 text-[56px] leading-none font-extrabold tracking-[-0.02em] text-pb-ink tabular-nums">
                    {latest ? latest.estimatedScore : '--'}
                    <span className="text-[18px] font-normal text-pb-muted"> / 1000</span>
                  </p>
                  <p className="text-[13px] font-semibold text-pb-green-700">
                    {
                      TOPCIT_GOAL_LEVEL_LABELS[
                        currentLevel as keyof typeof TOPCIT_GOAL_LEVEL_LABELS
                      ]
                    }
                  </p>
                </div>
                {latest ? (
                  <span className="inline-flex items-center rounded-full bg-pb-green-100 px-[10px] py-1 text-[11px] font-semibold text-pb-green-700">
                    {latest.changeFromPrevious >= 0 ? '↑' : '↓'}{' '}
                    {Math.abs(latest.changeFromPrevious)} vs last attempt
                  </span>
                ) : null}
              </div>

              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-pb-muted uppercase">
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
                  score={latest?.estimatedScore ?? 0}
                  rangeLow={latest?.rangeLow}
                  rangeHigh={latest?.rangeHigh}
                  goalLevel={map?.goalLevel ?? null}
                  practiceProgressScore={roughPracticeProgress}
                />
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-pb-muted">
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-pb-meter-fill"
                      aria-hidden="true"
                    />
                    Mock Exam score
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-pb-green-200" aria-hidden="true" />
                    Rough Practice Progress — unofficial
                  </span>
                </div>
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
              ) : (
                <div className="mt-6">
                  <p className="mb-2 text-[11px] font-bold tracking-[0.16em] text-pb-green-700 uppercase">
                    Biggest gain
                  </p>
                  <button
                    type="button"
                    onClick={
                      mockExamCoolingDown ? undefined : () => router.push('/practice/mock-exam')
                    }
                    disabled={mockExamCoolingDown}
                    className="flex w-full items-center gap-3.5 rounded-2xl border border-pb-ink bg-pb-surface p-3.5 text-left transition-[background,border-color] duration-200 hover:border-pb-ink hover:bg-pb-surface-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-pb-surface"
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-pb-ink bg-pb-surface text-pb-ink">
                      <MockExamIcon className="size-7" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold text-pb-ink">
                        Take a Mock Exam
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-green-700">
                          Recommended
                        </span>
                        <span className="rounded-full bg-pb-surface-3 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-muted">
                          75 items
                        </span>
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pb-ink text-pb-surface"
                    >
                      <PlayIcon className="size-3.5" />
                    </span>
                  </button>
                </div>
              )}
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
              <div className="mb-8">
                <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                  Mock exam performance
                </h2>
                <p className="mt-1 text-[12px] text-pb-muted">
                  Your recorded score across every Mock Exam
                </p>
              </div>
              <PbScoreTrendChart
                points={trendDisplayPoints}
                yMin={trendYMin}
                yMax={trendYMax}
                levelBoundaries={trendLevelBoundaries}
                hidePoints={trendPoints.length === 0}
              />
            </div>
          ) : analysisTab === 'map' ? (
            <div
              key="map"
              className={`${FILE_TAB_PANEL_CLASS} flex flex-col gap-5 motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              <div>
                <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                  Knowledge map
                </h2>
                <p className="mt-1 text-[12px] text-pb-muted">
                  Each node color shows how close you are to mastery
                </p>
              </div>
              {mapQuery.isPending ? (
                <SkeletonBlock className="mx-auto aspect-square w-full max-w-[640px]" />
              ) : mapQuery.isError || !map ? (
                <ErrorNote onRetry={() => void mapQuery.refetch()} />
              ) : (
                <section className="rounded-2xl bg-pb-surface p-3 sm:p-6">
                  {focusedAreaCode ? (
                    <div className="mb-2 flex justify-end px-1">
                      <button
                        type="button"
                        onClick={() => setFocusedAreaCode(null)}
                        className="text-xs font-semibold text-pb-green-700 hover:opacity-75"
                      >
                        Show all
                      </button>
                    </div>
                  ) : null}
                  <KnowledgeMapGraph
                    overview={map}
                    selectedSectionId={selectedSectionId}
                    onSelectSection={setSelectedSectionId}
                    focusedAreaCode={focusedAreaCode}
                    onFocusArea={setFocusedAreaCode}
                    goalLevel={map.goalLevel}
                  />
                  <div className="mt-3 px-1">
                    <KnowledgeMapLegend targetPercent={map.targetPercent} />
                  </div>
                  <div className="mt-3">
                    <KnowledgeMapSectionPanel
                      section={selectedSection}
                      area={selectedArea}
                      targetPercent={map.targetPercent}
                      onClose={() => setSelectedSectionId(null)}
                      onPracticeSection={handlePracticeSection}
                    />
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div
              key="radar"
              className={`${FILE_TAB_PANEL_CLASS} motion-safe:animate-[progress-fade-up_260ms_ease-out_both]`}
            >
              <div className="mb-4">
                <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                  Study radar
                </h2>
                <p className="mt-1 text-[12px] text-pb-muted">
                  Your profile across the four TOPCIT domains
                </p>
              </div>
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
              <div className="flex flex-col gap-2">
                <div ref={domainMenuRef} className="relative inline-block w-fit">
                  <button
                    type="button"
                    aria-label="Change domain"
                    aria-haspopup="listbox"
                    aria-expanded={domainMenuOpen}
                    onClick={() => setDomainMenuOpen((prev) => !prev)}
                    className="flex w-fit items-center gap-2 rounded-full py-1 pr-1 pl-1 text-left transition-colors duration-200 hover:bg-pb-surface-2"
                  >
                    <span className="text-[13px] font-bold text-pb-green-700">
                      {selectedByDomainCode}
                    </span>
                    <h3 className="text-[15px] font-bold text-pb-ink">
                      {byDomainArea?.name ?? selectedByDomainCode}
                    </h3>
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-pb-ink text-pb-ink">
                      <ChevronDownIcon
                        className={`size-3 text-pb-ink transition-transform duration-200 ${domainMenuOpen ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>

                  {domainMenuOpen ? (
                    <div
                      role="listbox"
                      aria-label="Domain"
                      className="absolute top-[calc(100%+8px)] left-0 z-[21] w-[min(280px,calc(100vw-2rem))] rounded-2xl border border-pb-border bg-pb-surface p-1.5 motion-safe:animate-[progress-fade-up_180ms_ease-out_both]"
                      style={{ boxShadow: 'var(--pb-shadow-pop)' }}
                    >
                      {(
                        map?.areas.map((area) => ({ value: area.code, label: area.name })) ?? [
                          { value: selectedByDomainCode, label: selectedByDomainCode },
                        ]
                      ).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          role="option"
                          aria-selected={option.value === selectedByDomainCode}
                          onClick={() => {
                            setByDomainCode(option.value as TopcitModuleCode);
                            setDomainMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] transition-colors duration-200 ${
                            option.value === selectedByDomainCode
                              ? 'bg-pb-green-50 font-bold text-pb-ink'
                              : 'font-semibold text-pb-ink hover:bg-pb-surface-3'
                          }`}
                        >
                          <span className="text-pb-green-700">{option.value}</span>
                          {option.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-4 text-[11px] text-pb-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full border border-pb-border-strong bg-pb-surface-3" />
                    Last attempt
                  </span>
                  {latestMockAttemptNumber !== null ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full border border-pb-green-600 bg-pb-green-500" />
                      Mock Exam #{latestMockAttemptNumber}
                    </span>
                  ) : null}
                </div>
              </div>

              {mapQuery.isPending ? (
                <SkeletonBlock className="h-[220px] w-full" />
              ) : mapQuery.isError || !byDomainArea ? (
                <ErrorNote onRetry={() => void mapQuery.refetch()} />
              ) : (
                <div className="flex flex-col gap-0.5">
                  {byDomainArea.sections.map((section) => {
                    const change = bySectionChange[section.id] ?? 0;
                    const currentPercent = section.masteryPercent ?? 0;
                    const previousPercent = Math.min(100, Math.max(0, currentPercent - change));
                    return (
                      <div key={section.id} className="flex flex-col gap-1.5 px-1 py-2.5">
                        <div className="flex items-center gap-3">
                          <span className="w-8 shrink-0 text-[12px] text-pb-muted">
                            {section.code}
                          </span>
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
                        <div className="flex flex-col gap-1 pl-11">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-pb-surface-3">
                            <div
                              className="h-full rounded-full bg-pb-border-strong"
                              style={{ width: `${previousPercent}%` }}
                            />
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-pb-surface-3">
                            <div
                              className="h-full rounded-full bg-pb-green-500"
                              style={{ width: `${currentPercent}%` }}
                            />
                          </div>
                        </div>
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
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-bold text-pb-ink">Mock Exam scores</p>
                  {history.length > 0 ? (
                    <p className="mt-1 text-[12px] text-pb-muted">
                      {history.length} session{history.length === 1 ? '' : 's'}
                    </p>
                  ) : null}
                </div>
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
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-pb-border-strong px-6 py-8 text-center">
                  <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                    Your score history appears after your first attempt
                  </p>
                  <p className="mt-1 max-w-sm text-[12px] text-pb-muted">
                    Take a Mock Exam to see your score, readiness estimate, and how it trends over
                    time.
                  </p>
                  <PbButton
                    variant="green"
                    size="md"
                    className="mt-3"
                    disabled={mockExamCoolingDown}
                    onClick={() => router.push('/practice/mock-exam')}
                  >
                    Start Mock Exam
                  </PbButton>
                </div>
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
