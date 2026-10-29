'use client';

export const dynamic = 'force-dynamic';

import { PebbleStudentShell, StudyPriorityCard, SyllabusModuleCard, TopicList } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useStudyPlanOverview } from '../../lib/hooks/use-study-plan-overview';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';

function EmptyPanel({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-pb-border-strong bg-pb-surface px-4 py-5 text-center text-[12px] text-pb-muted">
      {message}
    </div>
  );
}

/**
 * @description Concepts page — the student's current priority topic, the TOPCIT syllabus
 * competency areas, and the full topic list. Reads the same study-plan overview as `/study-plan`
 * (which now shows only the roadmap); this was formerly that page's "Concepts" tab.
 */
export default function ConceptsPage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = useStudyPlanOverview();
  // Not in the Pebble nav (Library supersedes it, see PEBBLE_STUDENT_NAV_ITEMS) — no item lights
  // up, which is correct since this page is reached by its own "Concepts" tab, not the sidebar.
  const shellProps = useStudentShellProps('');

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="flex min-w-0 flex-1 flex-col gap-5 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">Concepts</h1>
            <p className="mt-2.5 text-[13px] text-pb-muted">
              Explore TOPCIT competency areas and topics.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex rounded-full border border-pb-border bg-pb-surface p-1"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected="false"
                onClick={() => router.push('/study-plan')}
                className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
              >
                Roadmap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected="true"
                className="rounded-full bg-pb-ink px-3 py-1.5 text-[12px] font-semibold text-pb-surface transition-colors duration-200"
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

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-bold text-pb-ink">Your Priority</p>
            <StudyPriorityCard
              topicName={data.priority.topicName}
              moduleLabel={data.priority.moduleLabel}
              competencyPercent={data.priority.competencyPercent}
              reasonText={data.priority.reasonText}
              recommendedTopicCount={data.priority.recommendedTopicCount}
              estimatedMinutes={data.priority.estimatedMinutes}
              onContinue={() =>
                router.push(
                  data.priority.topicId
                    ? `/study-plan/session?topicId=${encodeURIComponent(data.priority.topicId)}`
                    : '/practice/zen',
                )
              }
            />
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[13px] font-bold text-pb-ink">TOPCIT Syllabus</p>
                <p className="text-[12px] text-pb-muted">
                  Explore the official TOPCIT competency areas and practice each topic at your own
                  pace.
                </p>
              </div>
              <span className="rounded-full bg-pb-surface-3 px-3 py-1 text-[12px] text-pb-muted">
                {data.moduleSummaries.length} areas · {data.totalQuestions} questions
              </span>
            </div>
            {data.moduleSummaries.length > 0 ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                {data.moduleSummaries.map((module) => (
                  <SyllabusModuleCard
                    key={module.code}
                    code={module.code}
                    name={module.name}
                    questionsCompleted={module.questionsCompleted}
                    questionsTotal={module.questionsTotal}
                  />
                ))}
              </div>
            ) : (
              <EmptyPanel message="Syllabus areas will appear when study-plan data is available." />
            )}
          </div>
          <TopicList
            topics={data.topics}
            moduleSummaries={data.moduleSummaries}
            onPracticeTopic={(topicId) =>
              router.push(`/study-plan/session?topicId=${encodeURIComponent(topicId)}`)
            }
          />
        </div>
      </div>
    </PebbleStudentShell>
  );
}
