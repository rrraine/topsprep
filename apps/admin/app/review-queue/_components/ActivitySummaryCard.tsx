'use client';

import {
  DashboardCard,
  DashboardSkeleton,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
} from '@topsprep/ui';
import { ACTIVITY_KIND_META, ACTIVITY_SUMMARY_KINDS } from '../../constants/review-queue.constant';
import { useActivitySummary } from '../../../lib/hooks/use-review-queue';
import { formatDay } from './format.util';
import { personLabel } from './ReviewQueueList';

/**
 * @description This week in the question bank (Monday to Sunday, Asia/Manila): how many questions
 * were added, imported, sent for review, approved, rejected, edited and deleted, then who did what,
 * busiest first. The full list of events is in the history below it.
 */
export function ActivitySummaryCard(): React.JSX.Element {
  const { data, isPending, isError, refetch } = useActivitySummary();

  return (
    <DashboardCard
      title="This week"
      subtitle={
        data ? `${formatDay(data.weekStart)} – ${formatDay(data.weekEnd)}` : 'Monday to Sunday'
      }
    >
      {isPending ? (
        <DashboardSkeleton minHeight={180} />
      ) : isError || !data ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="text-sm font-semibold text-pb-ink">
            Couldn&apos;t load this week&apos;s summary.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.secondary}`}
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
            {ACTIVITY_SUMMARY_KINDS.map((kind) => (
              <div
                key={kind}
                className="flex flex-col gap-1 rounded-2xl bg-pb-surface-2 px-3.5 py-3"
              >
                <dt className="text-xs text-pb-muted">{ACTIVITY_KIND_META[kind].summary}</dt>
                <dd className="text-2xl leading-none font-bold text-pb-ink tabular-nums">
                  {data.counts[kind].toLocaleString()}
                </dd>
              </div>
            ))}
          </dl>

          <section className="flex flex-col gap-2">
            <h3 className="text-[11px] font-bold tracking-wide text-pb-muted uppercase">
              Who did what
            </h3>
            {data.people.length === 0 ? (
              <p className="text-sm text-pb-muted">No activity yet this week.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-pb-divider">
                {data.people.map(({ person, added, approved, rejected, edited }) => {
                  const parts = [
                    added ? `added ${added}` : null,
                    approved ? `approved ${approved}` : null,
                    rejected ? `rejected ${rejected}` : null,
                    edited ? `edited ${edited}` : null,
                  ].filter(Boolean);
                  return (
                    <li
                      key={person.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2"
                    >
                      <span className="text-sm font-semibold text-pb-ink">
                        {personLabel(person)}
                      </span>
                      <span className="text-xs text-pb-muted">{parts.join(' · ')}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </DashboardCard>
  );
}
