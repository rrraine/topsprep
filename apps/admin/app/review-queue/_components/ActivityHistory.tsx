'use client';

import type { QuestionBankActivityEvent, QuestionBankActivityKind } from '@topsprep/types';
import { QUESTION_BANK_ACTIVITY_KINDS } from '@topsprep/types';
import {
  ChevronDownIcon,
  DashboardCard,
  DashboardEmptyState,
  FieldSelect,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CHIP,
  PB_CHIP_TONE,
  PB_SPINNER,
} from '@topsprep/ui';
import { useState } from 'react';
import { ACTIVITY_KIND_META } from '../../constants/review-queue.constant';
import {
  useActivityHistory,
  useActivityPeople,
  type ActivityFilters,
} from '../../../lib/hooks/use-review-queue';
import { formatDateTime, formatRelative } from './format.util';
import { personLabel } from './ReviewQueueList';

const ALL = '';

const KIND_OPTIONS: { value: QuestionBankActivityKind | typeof ALL; label: string }[] = [
  { value: ALL, label: 'All activity' },
  ...QUESTION_BANK_ACTIVITY_KINDS.map((kind) => ({
    value: kind,
    label: ACTIVITY_KIND_META[kind].filter,
  })),
];

/** @description "Carla Santos rejected "Which device…" · Network Devices", as one line. */
function EventLine({ event }: { event: QuestionBankActivityEvent }): React.JSX.Element {
  const what =
    event.kind === 'imported'
      ? `${event.count} question${event.count === 1 ? '' : 's'}`
      : event.questionExcerpt
        ? `"${event.questionExcerpt}"`
        : 'a question';
  return (
    <li className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm text-pb-ink">
          <span className="font-semibold">{personLabel(event.actor)}</span>{' '}
          {ACTIVITY_KIND_META[event.kind].verb} {what}
          {event.topicName ? <span className="text-pb-muted"> · {event.topicName}</span> : null}
        </p>
        {event.reason ? (
          <p className="rounded-xl bg-pb-red-50 px-3 py-2 text-xs text-pb-red-700">
            {event.reason}
          </p>
        ) : null}
        {event.aboutYourQuestion ? (
          <span className={`${PB_CHIP} ${PB_CHIP_TONE.building} w-fit`}>Your question</span>
        ) : null}
      </div>
      <time
        dateTime={event.occurredAt}
        title={formatDateTime(event.occurredAt)}
        className="shrink-0 text-xs text-pb-muted"
      >
        {formatRelative(event.occurredAt)}
      </time>
    </li>
  );
}

/**
 * @description Everything that happened in the question bank, newest first: who added, imported,
 * edited, sent, approved, rejected, moved or deleted which question, with the reason for a
 * rejection. Filters by kind of activity, by person, and to the viewer's own questions; loads ten
 * at a time with Show more.
 */
export function ActivityHistory(): React.JSX.Element {
  const [filters, setFilters] = useState<ActivityFilters>({
    kind: null,
    actorId: null,
    mine: false,
  });
  const people = useActivityPeople();
  const history = useActivityHistory(filters);
  const events = history.data?.pages.flatMap((page) => page.items) ?? [];
  const isFiltered = filters.kind !== null || filters.actorId !== null || filters.mine;

  const personOptions = [
    { value: ALL, label: 'Everyone' },
    ...(people.data ?? []).map((person) => ({ value: person.id, label: personLabel(person) })),
  ];

  return (
    <DashboardCard title="History" subtitle="Every change to the question bank, newest first">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <FieldSelect
            label="Type of activity"
            value={filters.kind ?? ALL}
            options={KIND_OPTIONS}
            onChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                kind: (value || null) as QuestionBankActivityKind | null,
              }))
            }
          />
          <FieldSelect
            label="Person"
            value={filters.actorId ?? ALL}
            options={personOptions}
            onChange={(value) => setFilters((prev) => ({ ...prev, actorId: value || null }))}
          />
          <label className="flex h-11 cursor-pointer items-center gap-2.5 rounded-full border border-pb-border px-4 text-[13px] font-semibold text-pb-ink">
            <input
              type="checkbox"
              checked={filters.mine}
              onChange={(event) => setFilters((prev) => ({ ...prev, mine: event.target.checked }))}
              className="size-4 accent-pb-green-700"
            />
            Only my questions
          </label>
        </div>

        {history.isPending ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-10 animate-pulse rounded-xl bg-pb-surface-3" />
            ))}
          </div>
        ) : history.isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load the history.</p>
            <button
              type="button"
              onClick={() => void history.refetch()}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.secondary}`}
            >
              Try again
            </button>
          </div>
        ) : events.length === 0 ? (
          <DashboardEmptyState
            message={isFiltered ? 'Nothing matches these filters.' : 'No activity yet.'}
            minHeight={160}
          />
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-pb-divider">
              {events.map((event) => (
                <EventLine key={event.id} event={event} />
              ))}
            </ul>
            {history.hasNextPage ? (
              <button
                type="button"
                onClick={() => void history.fetchNextPage()}
                disabled={history.isFetchingNextPage}
                aria-busy={history.isFetchingNextPage}
                className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary} self-center`}
              >
                {history.isFetchingNextPage ? (
                  <span className={PB_SPINNER} />
                ) : (
                  <ChevronDownIcon className="size-3" />
                )}
                Show more
              </button>
            ) : null}
          </>
        )}
      </div>
    </DashboardCard>
  );
}
