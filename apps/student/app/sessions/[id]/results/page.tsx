'use client';

import type { SessionResult } from '@topsprep/types';
import {
  PbButton,
  PbPageLoader,
  PbPagination,
  PbScoreRing,
  PbSegmented,
  PebbleMinimalTopBar,
  PlayIcon,
} from '@topsprep/ui';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { resultsScoreSummary } from '../../../../lib/simulation-score';
import {
  groupResultRows,
  partLabel,
  resultSubtotalLabel,
  resultTileLabel,
} from '../../../../lib/simulation-exam-numbers';
import { useSessionResult } from '../../../../lib/hooks/use-session-result';
import { DomainDeltaRow } from './_components/DomainDeltaRow';
import { QuestionRow } from './_components/QuestionRow';
import { TopicDeltaRow } from './_components/TopicDeltaRow';

type ResultsFilter = 'all' | 'right' | 'wrong';

const MODE_LABEL: Record<SessionResult['mode'], string> = {
  ZEN: 'Zen Mode',
  TARGETED: 'Targeted Practice',
  MOCK_EXAM: 'Mock Exam',
};

const PAGE_SIZE = 5;

export default function SessionResultsPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const sessionId = params.id;
  const { data, error, isLoading } = useSessionResult(sessionId);

  const [filter, setFilter] = useState<ResultsFilter>('all');
  const [page, setPage] = useState(1);

  const items = useMemo(() => data?.items ?? [], [data]);
  const correctCount = items.filter((item) => item.status === 'right').length;
  const unansweredCount = items.filter((item) => item.status === 'unanswered').length;
  // A skipped-but-viewed question counts as wrong (it earned 0 points) — the gray "unanswered"
  // tile color stays as its own status, only the Wrong count/filter folds it in.
  const wrongCount = items.filter((item) => item.status === 'wrong').length + unansweredCount;
  // A question the AI rubric couldn't grade (Description/Critical Thinking, `status: 'self'` —
  // see `SessionResultItem`'s doc comment) drops its `maxPoints` out of the total: it never
  // earned a verdict, so it shouldn't silently count against the score like a miss would.
  // A TOPCIT Simulation Exam scores against the whole paper's points (`paperTotalPoints`) instead.
  const {
    earned: earnedPoints,
    total: totalPoints,
    simulation,
  } = resultsScoreSummary(items, data?.paperTotalPoints);

  // v4.1: the question-order sort toggle was removed — rows are always in question order.
  // Self-check questions have no filter of their own; they show under All. The Wrong filter
  // also surfaces unanswered questions, since those count as wrong (see `wrongCount` above).
  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (filter === 'all') return true;
        if (filter === 'wrong') return item.status === 'wrong' || item.status === 'unanswered';
        return item.status === filter;
      }),
    [items, filter],
  );

  // A Simulation Exam lists its rows under the original TOPCIT question numbers (a number split
  // into parts shows its subtotal over its part rows); pages then count numbers, not rows.
  const numbered = items.some((item) => item.displayNumber !== undefined);
  const subtotals = useMemo(
    () => new Map(groupResultRows(items).map((group) => [group.number, group])),
    [items],
  );
  const filteredGroups = useMemo(() => groupResultRows(filtered), [filtered]);
  const pageGroups = filteredGroups.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function changeFilter(next: string): void {
    setFilter(next as ResultsFilter);
    setPage(1);
  }

  function openQuestion(index: number): void {
    router.push(`/sessions/${sessionId}/results/q/${index}?filter=${filter}&page=${page}`);
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Results" />
        <PbPageLoader label="Loading results…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Results" />
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">
            Couldn&apos;t load this session&apos;s results.
          </p>
          <PbButton variant="secondary" onClick={() => router.push('/dashboard')}>
            Return to dashboard
          </PbButton>
        </div>
      </div>
    );
  }

  // Every question the session gave can be reviewed — answered or not — so Review answers shows
  // whenever there's anything to review, and opens the full run from the first question.
  const canReview = items.length > 0;

  function handleReview(): void {
    router.push(`/sessions/${sessionId}/results/q/${items[0]?.index ?? 1}?filter=all&page=1`);
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface">
      <PebbleMinimalTopBar
        label={
          data.paperTotalPoints !== undefined ? 'TOPCIT Simulation Exam' : MODE_LABEL[data.mode]
        }
      />
      <div
        className="mx-auto flex w-full max-w-[820px] flex-col gap-4 px-6 pt-6 pb-10"
        style={{
          backgroundImage: 'radial-gradient(rgba(53,53,53,0.1) 1.2px, transparent 1.7px)',
          backgroundSize: '26px 26px',
          backgroundPosition: '13px 13px',
        }}
      >
        {/* Hero card */}
        <div className="flex items-center gap-6 rounded-[24px] border border-pb-border bg-pb-surface p-7">
          <PbScoreRing
            fraction={totalPoints > 0 ? earnedPoints / totalPoints : 0}
            value={`${earnedPoints}/${totalPoints}`}
            caption="points"
            ariaLabel={`${earnedPoints} of ${totalPoints} points`}
          />

          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{data.title}</h1>
            {simulation ? (
              <p className="text-[13px] font-semibold text-pb-ink">
                {simulation.earnedLabel} · {simulation.percentLabel}
              </p>
            ) : null}
            {simulation?.ungradedNote ? (
              <p className="text-[12px] text-pb-muted">{simulation.ungradedNote}</p>
            ) : null}
            <div className="flex gap-2">
              <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
                {correctCount} correct
              </span>
              {wrongCount > 0 ? (
                <span className="rounded-full bg-pb-red-50 px-2.5 py-1 text-[11px] font-semibold text-pb-red-700">
                  {wrongCount} missed
                </span>
              ) : null}
              {unansweredCount > 0 ? (
                <span className="rounded-full bg-pb-surface-3 px-2.5 py-1 text-[11px] font-semibold text-pb-muted">
                  {unansweredCount} not answered
                </span>
              ) : null}
            </div>
            <div className="mt-1.5 flex items-center gap-4">
              {data.mode === 'MOCK_EXAM' ? (
                <PbButton
                  size="md"
                  onClick={() => router.push(`/practice/mock-exam/${sessionId}/result`)}
                >
                  Back to score
                </PbButton>
              ) : (
                <PbButton size="md" onClick={() => router.push('/dashboard')}>
                  Return to dashboard
                </PbButton>
              )}
              {canReview ? (
                <PbButton
                  size="md"
                  variant="green"
                  onClick={handleReview}
                  iconLeft={<PlayIcon className="size-3.5" />}
                >
                  Review answers
                </PbButton>
              ) : null}
            </div>
          </div>
        </div>

        {/* This session card — mastery change per domain/topic; a Mock Exam has none (its score
            summary lives on its own result page). */}
        {data.mode !== 'MOCK_EXAM' ? (
          <div className="rounded-[20px] border border-pb-border bg-pb-surface p-5">
            <h2 className="text-[15px] font-bold text-pb-ink">This session</h2>
            {data.topicDeltas ? (
              <>
                <p className="mt-0.5 text-[12px] text-pb-muted">
                  {data.topicDeltas.length === 1 ? 'Topic you chose' : 'Topics you chose'}
                </p>
                <div className="mt-3 flex flex-col divide-y divide-pb-divider">
                  {data.topicDeltas.map((delta) => (
                    <TopicDeltaRow key={delta.topicId} delta={delta} />
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-3 flex flex-col divide-y divide-pb-divider">
                {data.domainDeltas.map((delta) => (
                  <DomainDeltaRow key={delta.code} delta={delta} />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* Questions card */}
        <div className="rounded-[20px] border border-pb-border bg-pb-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-bold text-pb-ink">Questions</h2>
            <div className="flex flex-wrap items-center gap-2">
              <PbSegmented
                aria-label="Filter questions"
                activeId={filter}
                onChange={changeFilter}
                options={[
                  { id: 'all', label: 'All', count: items.length },
                  { id: 'right', label: 'Correct', count: correctCount },
                  { id: 'wrong', label: 'Wrong', count: wrongCount },
                ]}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {pageItems.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-pb-muted">
                {filter === 'wrong' ? 'No missed questions. Nice work.' : 'No questions here.'}
              </p>
            ) : numbered ? (
              pageGroups.map((group) => {
                const whole = subtotals.get(group.number) ?? group;
                if (whole.rows.length <= 1) {
                  const row = group.rows[0]!;
                  return (
                    <QuestionRow
                      key={row.questionId}
                      item={row}
                      tileLabel={resultTileLabel(row)}
                      onOpen={() => openQuestion(row.index)}
                    />
                  );
                }
                return (
                  <section
                    key={`number-${group.number}`}
                    aria-label={`Question ${group.number}`}
                    className="flex flex-col gap-2 rounded-2xl border border-pb-divider bg-pb-surface-2 p-2.5"
                  >
                    <h3 className="px-1.5 text-[13px] font-bold text-pb-ink">
                      {resultSubtotalLabel(whole)}
                    </h3>
                    {group.rows.map((row) => (
                      <QuestionRow
                        key={row.questionId}
                        item={row}
                        tileLabel={resultTileLabel(row)}
                        partLabel={row.partNumber ? partLabel(row.partNumber) : undefined}
                        alwaysShowAnswers
                        onOpen={() => openQuestion(row.index)}
                      />
                    ))}
                  </section>
                );
              })
            ) : (
              pageItems.map((item) => (
                <QuestionRow
                  key={item.questionId}
                  item={item}
                  onOpen={() => openQuestion(item.index)}
                />
              ))
            )}
          </div>

          <PbPagination
            className="mt-4"
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={numbered ? filteredGroups.length : filtered.length}
            onPageChange={setPage}
          />
        </div>
      </div>
    </div>
  );
}
