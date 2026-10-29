'use client';

import { useQuery } from '@tanstack/react-query';
import type { TopcitModuleCode } from '@topsprep/types';
import {
  KnowledgeMapGraph,
  KnowledgeMapLegend,
  KnowledgeMapSectionPanel,
  KnowledgeMapSubjectList,
  PageHeader,
  PebbleStudentShell,
  StudyProfileRadarCard,
} from '@topsprep/ui';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState } from 'react';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { fetchKnowledgeMap, fetchStudyProfileRadar } from '../../lib/progress-api';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';

type ProgressTab = 'map' | 'radar';

const TOPCIT_MODULE_CODES: ReadonlySet<string> = new Set(['M1', 'M2', 'M3', 'M4']);

const TABS: Array<{ id: ProgressTab; label: string }> = [
  { id: 'map', label: 'Knowledge Map' },
  { id: 'radar', label: 'Study Profile Radar' },
];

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
  const tab: ProgressTab = searchParams.get('tab') === 'radar' ? 'radar' : 'map';
  const shellProps = useStudentShellProps('progress');
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();

  const mapQuery = useQuery({
    queryKey: ['progress', 'knowledge-map'],
    queryFn: ({ signal }) => fetchKnowledgeMap(signal),
  });
  const radarQuery = useQuery({
    queryKey: ['progress', 'radar'],
    queryFn: ({ signal }) => fetchStudyProfileRadar(signal),
  });

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  // `?focus=M2` (from the dashboard's TOPCIT Profile) opens the map focused on that subject.
  const focusParam = searchParams.get('focus');
  const [focusedAreaCode, setFocusedAreaCode] = useState<TopcitModuleCode | null>(
    focusParam && TOPCIT_MODULE_CODES.has(focusParam) ? (focusParam as TopcitModuleCode) : null,
  );
  const closePanel = useCallback(() => setSelectedSectionId(null), []);

  const map = mapQuery.data;
  const selectedArea =
    map?.areas.find((area) => area.sections.some((section) => section.id === selectedSectionId)) ??
    null;
  const selectedSection =
    selectedArea?.sections.find((section) => section.id === selectedSectionId) ?? null;

  const practiceTopic = (topicId: string): void =>
    router.push(`/study-plan/session?topicId=${encodeURIComponent(topicId)}`);

  return (
    <PebbleStudentShell {...shellProps}>
      <main className="flex min-w-0 flex-1 flex-col gap-5 pt-4">
        {/* TODO(design): PageHeader's own NotificationBell duplicates the shell's — fold this
            into a plain Pebble page title in Phase 3 (progress-screen restyle), same note as
            `/dashboard`, `/practice`. */}
        <PageHeader
          title="Progress"
          subtitle="Where you stand across the TOPCIT syllabus — measured against your own goal."
          notificationItems={notifications.items}
          onMarkAllRead={markAllRead}
          onNotificationClick={openNotification}
          notificationsHaveError={Boolean(notificationsError)}
        />

        <div
          role="tablist"
          aria-label="Progress views"
          className="flex gap-1 border-b border-pb-border"
        >
          {TABS.map((entry) => {
            const active = entry.id === tab;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  router.replace(entry.id === 'radar' ? '/progress?tab=radar' : '/progress', {
                    scroll: false,
                  })
                }
                className={`relative px-3 pb-3 text-sm font-semibold transition-colors duration-200 sm:px-4 ${
                  active ? 'text-pb-ink' : 'text-pb-faint hover:text-pb-ink'
                }`}
              >
                {entry.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-pb-green-700 transition-[opacity,scale] duration-300 ${
                    active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {tab === 'map' ? (
          <div
            key="map"
            className="flex flex-col gap-5 motion-safe:animate-[progress-fade-up_260ms_ease-out_both]"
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
                    onPracticeTopic={practiceTopic}
                  />
                </div>
              </>
            )}
          </div>
        ) : (
          <div key="radar" className="motion-safe:animate-[progress-fade-up_260ms_ease-out_both]">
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
      </main>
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
