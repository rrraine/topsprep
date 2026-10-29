'use client';

import type { SessionResult, SessionResultItem } from '@topsprep/types';
import {
  PbButton,
  PbPagination,
  PbSegmented,
  PbSelect,
  PebbleMinimalTopBar,
  PlayIcon,
} from '@topsprep/ui';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useSessionResult } from '../../../../lib/hooks/use-session-result';
import { DomainDeltaRow } from './_components/DomainDeltaRow';
import { QuestionRow } from './_components/QuestionRow';

type ResultsFilter = 'all' | 'right' | 'wrong' | 'self';
type ResultsSort = 'order' | 'type';

const TYPE_SORT_ORDER: Record<SessionResultItem['type'], number> = {
  'multiple-choice': 0,
  'short-answer': 1,
  description: 2,
  performance: 3,
};

const MODE_LABEL: Record<SessionResult['mode'], string> = {
  ZEN: 'Zen Mode',
  STUDY_AREA: 'Study Area',
  TARGETED: 'Review',
};

const PAGE_SIZE = 5;

export default function SessionResultsPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const sessionId = params.id;
  const { data, error, isLoading } = useSessionResult(sessionId);

  const [filter, setFilter] = useState<ResultsFilter>('all');
  const [sort, setSort] = useState<ResultsSort>('order');
  const [page, setPage] = useState(1);

  const items = useMemo(() => data?.items ?? [], [data]);
  const correctCount = items.filter((item) => item.status === 'right').length;
  const wrongCount = items.filter((item) => item.status === 'wrong').length;
  const selfCount = items.filter((item) => item.status === 'self').length;
  const totalPoints = items.reduce((sum, item) => sum + item.maxPoints, 0);
  const earnedPoints = items.reduce((sum, item) => sum + item.points, 0);

  const filtered = useMemo(() => {
    const byFilter = items.filter((item) => filter === 'all' || item.status === filter);
    const sorted = [...byFilter];
    if (sort === 'type') sorted.sort((a, b) => TYPE_SORT_ORDER[a.type] - TYPE_SORT_ORDER[b.type]);
    return sorted;
  }, [items, filter, sort]);

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function changeFilter(next: string): void {
    setFilter(next as ResultsFilter);
    setPage(1);
  }

  function changeSort(next: string): void {
    setSort(next as ResultsSort);
    setPage(1);
  }

  function openQuestion(index: number): void {
    router.push(
      `/sessions/${sessionId}/results/q/${index}?filter=${filter}&sort=${sort}&page=${page}`,
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Results" />
        <div className="py-16 text-center text-[13px] text-pb-muted">Loading results…</div>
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
            Back to dashboard
          </PbButton>
        </div>
      </div>
    );
  }

  const primaryLabel = wrongCount > 0 ? 'Review answers' : 'Back to dashboard';
  const firstMissedIndex = items.find((item) => item.status === 'wrong')?.index ?? 1;

  function handlePrimaryAction(): void {
    if (wrongCount > 0) {
      setFilter('all');
      openQuestion(firstMissedIndex);
      return;
    }
    router.push('/dashboard');
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface">
      <PebbleMinimalTopBar label={MODE_LABEL[data.mode]} />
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
          <div
            className="relative flex size-[112px] shrink-0 items-center justify-center rounded-full"
            style={{
              background: `conic-gradient(var(--pb-green-500) ${
                totalPoints > 0 ? (earnedPoints / totalPoints) * 360 : 0
              }deg, var(--pb-surface-3) 0deg)`,
            }}
          >
            <div className="flex size-[86px] flex-col items-center justify-center rounded-full bg-pb-surface">
              <span className="text-[20px] font-bold text-pb-ink">
                {earnedPoints}/{totalPoints}
              </span>
              <span className="text-[11px] font-semibold text-pb-muted">points</span>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{data.title}</h1>
            <div className="flex gap-2">
              <span className="rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
                {correctCount} correct
              </span>
              {wrongCount > 0 ? (
                <span className="rounded-full bg-pb-red-50 px-2.5 py-1 text-[11px] font-semibold text-pb-red-700">
                  {wrongCount} missed
                </span>
              ) : null}
            </div>
            <div className="mt-1.5 flex items-center gap-4">
              <PbButton
                size="md"
                onClick={handlePrimaryAction}
                iconLeft={wrongCount > 0 ? <PlayIcon className="size-3.5" /> : undefined}
              >
                {primaryLabel}
              </PbButton>
              {primaryLabel !== 'Back to dashboard' ? (
                <button
                  type="button"
                  onClick={() => router.push('/dashboard')}
                  className="text-[13px] font-semibold text-pb-ink underline decoration-[0.5px] underline-offset-[3px] hover:text-pb-green-700"
                >
                  Back to dashboard
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* This session card */}
        <div className="rounded-[20px] border border-pb-border bg-pb-surface p-5">
          <h2 className="text-[15px] font-bold text-pb-ink">This session</h2>
          <div className="mt-3 flex flex-col divide-y divide-pb-divider">
            {data.domainDeltas.map((delta) => (
              <DomainDeltaRow key={delta.code} delta={delta} />
            ))}
          </div>
        </div>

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
                  { id: 'self', label: 'Self-check', count: selfCount },
                ]}
              />
              <PbSelect
                size={38}
                aria-label="Sort questions"
                value={sort}
                onChange={changeSort}
                options={[
                  { value: 'order', label: 'Question order' },
                  { value: 'type', label: 'Question type' },
                ]}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {pageItems.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-pb-muted">
                {filter === 'wrong' ? 'No missed questions. Nice work.' : 'No questions here.'}
              </p>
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
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </div>
      </div>
    </div>
  );
}
