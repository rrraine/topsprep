'use client';

export const dynamic = 'force-dynamic';

import { PebbleStudentShell } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useStudyPlanOverview } from '../../lib/hooks/use-study-plan-overview';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { SYLLABUS_MODULES } from '../constants/study-plan.constant';

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function EmptyPanel({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-pb-border-strong bg-pb-surface px-4 py-5 text-center text-[12px] text-pb-muted">
      {message}
    </div>
  );
}

function CalendarPanel(): React.JSX.Element {
  const currentDate = new Date();
  const monthLabel = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  const leadingEmptyDays = (firstDay + 6) % 7;
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();

  return (
    <section className="rounded-2xl border border-pb-border bg-pb-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[13px] font-bold text-pb-ink">Schedule</h2>
        <span className="text-[10px] text-pb-muted">No study dates yet</span>
      </div>
      <div className="mb-3 flex items-center justify-between text-[12px] font-semibold text-pb-ink">
        <button
          type="button"
          aria-label="Previous month"
          className="text-pb-muted hover:text-pb-ink"
        >
          ‹
        </button>
        <span>{monthLabel}</span>
        <button type="button" aria-label="Next month" className="text-pb-muted hover:text-pb-ink">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-2 text-center text-[9px] text-pb-muted">
        {WEEKDAY_LABELS.map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
        {Array.from({ length: leadingEmptyDays }, (_, index) => (
          <span key={`empty-${index}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const dayNumber = index + 1;
          const isToday = dayNumber === currentDate.getDate();
          return (
            <span
              key={dayNumber}
              className={`mx-auto flex size-5 items-center justify-center rounded-full ${isToday ? 'bg-pb-ink font-bold text-pb-surface' : 'text-pb-ink'}`}
            >
              {dayNumber}
            </span>
          );
        })}
      </div>
      <div className="mt-4 flex gap-3 text-[9px] text-pb-muted">
        <span>
          <i className="mr-1 inline-block size-1.5 rounded-full bg-pb-green-500" />
          Study day
        </span>
        <span>
          <i className="mr-1 inline-block size-1.5 rounded-full bg-pb-border-strong" />
          Today
        </span>
      </div>
    </section>
  );
}

export default function StudyPlanPage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = useStudyPlanOverview();
  const activeItemId = 'study-plan';
  const totalQuestionsCompleted = data.moduleSummaries.reduce(
    (total, module) => total + module.questionsCompleted,
    0,
  );
  const totalQuestionsAvailable = data.moduleSummaries.reduce(
    (total, module) => total + module.questionsTotal,
    0,
  );
  const overallProgress =
    totalQuestionsAvailable > 0
      ? Math.round((totalQuestionsCompleted / totalQuestionsAvailable) * 100)
      : 0;
  const weakTopics = data.topics.filter(
    (topic) => topic.status === 'priority' || topic.status === 'developing',
  );
  const shellProps = useStudentShellProps(activeItemId);

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="flex min-w-0 flex-1 flex-col gap-5 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">Study Plan</h1>
            <p className="text-[13px] text-pb-muted">What should I study next?</p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex rounded-full border border-pb-border bg-pb-surface p-1"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected="true"
                className="rounded-full bg-pb-ink px-3 py-1.5 text-[12px] font-semibold text-pb-surface transition-colors"
              >
                Roadmap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected="false"
                onClick={() => router.push('/concepts')}
                className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-pb-muted transition-colors hover:bg-pb-surface-3"
              >
                Concepts
              </button>
            </div>
          </div>
        </div>

        {error ? (
          <p className="text-[12px] text-pb-red-600">
            Couldn&apos;t reach the study plan service — showing empty data below.
          </p>
        ) : null}

        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_220px]">
          <div className="flex min-w-0 flex-col gap-4">
            <section className="rounded-2xl border border-pb-border bg-pb-surface p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-pb-muted uppercase">
                    Plan progress
                  </p>
                  <p className="mt-1 text-[12px] text-pb-muted">
                    Your TOPCIT goal and study progress
                  </p>
                </div>
                {data.totalQuestions > 0 ? (
                  <p className="text-[13px] font-bold text-pb-ink">
                    {data.totalQuestions} questions
                  </p>
                ) : null}
              </div>
              <div className="mt-4">
                <div className="h-2 rounded-full bg-pb-surface-3">
                  <div
                    className="h-full rounded-full bg-pb-green-500"
                    style={{ width: `${overallProgress}%` }}
                  />
                </div>
                {data.moduleSummaries.length === 0 ? (
                  <p className="mt-2 text-[10px] text-pb-muted">No progress data yet</p>
                ) : null}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {SYLLABUS_MODULES.map(({ code: moduleCode }) => {
                  const moduleSummary = data.moduleSummaries.find(
                    (summary) => summary.code === moduleCode,
                  );
                  const progress =
                    moduleSummary && moduleSummary.questionsTotal > 0
                      ? Math.round(
                          (moduleSummary.questionsCompleted / moduleSummary.questionsTotal) * 100,
                        )
                      : 0;
                  return (
                    <div key={moduleCode} className="rounded-lg bg-pb-surface-2 p-3">
                      <div className="flex justify-between text-[10px] font-semibold text-pb-ink">
                        <span>{moduleCode}</span>
                        <span>{moduleSummary ? `${progress}%` : '—'}</span>
                      </div>
                      {moduleSummary ? (
                        <p className="mt-1 truncate text-[12px] text-pb-muted">
                          {moduleSummary.name}
                        </p>
                      ) : null}
                      <div className="mt-3 h-1 rounded-full bg-pb-surface-3">
                        <div
                          className="h-full rounded-full bg-pb-green-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-pb-border bg-pb-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-pb-muted uppercase">
                    Weak areas
                  </p>
                  <p className="mt-1 text-[12px] text-pb-muted">Study these first</p>
                </div>
                {weakTopics.length > 0 ? (
                  <span className="text-[10px] text-pb-muted">{weakTopics.length} topics</span>
                ) : null}
              </div>
              {weakTopics.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {weakTopics.map((topic) => (
                    <div key={topic.id} className="rounded-xl bg-pb-red-50 px-3 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-semibold text-pb-ink">
                          {topic.name}
                        </span>
                        <span className="text-[10px] font-bold text-pb-red-700">
                          {topic.competencyPercent ?? '—'}%
                        </span>
                      </div>
                      <div className="mt-2 h-1 rounded-full bg-pb-surface">
                        <div
                          className="h-full rounded-full bg-pb-red-300"
                          style={{ width: `${topic.competencyPercent ?? 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyPanel message="Weak areas will appear after the diagnostic assessment." />
              )}
            </section>

            <section className="rounded-2xl border border-pb-border bg-pb-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-pb-muted uppercase">
                    This week
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-pb-ink">Your study schedule</p>
                </div>
                <span className="rounded-full bg-pb-surface-2 px-2 py-1 text-[10px] text-pb-muted">
                  No week selected
                </span>
              </div>
              <EmptyPanel message="No study sessions are scheduled yet." />
            </section>
          </div>

          <aside className="flex min-w-0 flex-col gap-4">
            <section className="rounded-2xl border border-pb-border bg-pb-surface p-4">
              <p className="text-[10px] font-bold tracking-[0.16em] text-pb-green-700 uppercase">
                Today
              </p>
              <h2 className="mt-1 text-[13px] font-bold text-pb-ink">Today&apos;s queue</h2>
              <div className="mt-3">
                <EmptyPanel message="No sessions queued" />
              </div>
              <button
                type="button"
                disabled
                className="mt-3 h-9 w-full rounded-full bg-pb-surface-3 text-[12px] font-semibold text-pb-muted"
              >
                Start all
              </button>
            </section>
            <CalendarPanel />
            <section className="rounded-2xl border border-pb-border bg-pb-surface p-4">
              <p className="text-[10px] font-bold tracking-[0.16em] text-pb-muted uppercase">
                Up next
              </p>
              <div className="mt-3">
                <EmptyPanel message="Nothing scheduled yet" />
              </div>
            </section>
          </aside>
        </div>
      </div>
    </PebbleStudentShell>
  );
}
