import type { AdminDashboardSummary } from '@topsprep/types';
import { DashboardSkeleton, PB_CARD, PB_CHIP, PB_CHIP_TONE } from '@topsprep/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PebbleIcon, type PebbleIconName } from '../../_components/brand/PebbleIcon';

interface SummaryCardProps {
  label: string;
  icon: PebbleIconName;
  /** `null` shows an em dash: the figure couldn't be loaded. */
  value: number | null;
  /** Supporting figures, e.g. "18 active this week". Hidden when `value` is null. */
  details: ReactNode[];
  /** Optional chip next to the label, e.g. "Needs review". */
  badge?: ReactNode;
  link?: { href: string; label: string };
}

/**
 * @description One summary card: icon tile and label, a large figure, and up to two supporting
 * lines. When its data is missing it shows "—" and "Couldn't load these figures." instead of a
 * zero that would read as a real count.
 */
function SummaryCard({
  label,
  icon,
  value,
  details,
  badge,
  link,
}: SummaryCardProps): React.JSX.Element {
  const loaded = value !== null;
  return (
    <section aria-label={label} className={`${PB_CARD} flex min-w-0 flex-col gap-4 px-[22px] py-5`}>
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-pb-surface-3">
          <PebbleIcon name={icon} className="size-7" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-bold">{label}</h2>
        {loaded ? badge : null}
      </div>

      <p className="text-[34px] leading-none font-bold tracking-[-0.02em] tabular-nums">
        {loaded ? value.toLocaleString() : '—'}
      </p>

      {loaded ? (
        <ul className="flex flex-col gap-1.5 text-xs text-pb-muted">
          {details.map((detail, index) => (
            <li key={index}>{detail}</li>
          ))}
        </ul>
      ) : (
        <p role="status" className="text-xs text-pb-muted">
          Couldn&apos;t load these figures.
        </p>
      )}

      {loaded && link ? (
        <Link
          href={link.href}
          className="pb-hit mt-auto w-fit text-xs font-semibold text-pb-ink transition-colors hover:text-pb-green-700"
        >
          {link.label} →
        </Link>
      ) : null}
    </section>
  );
}

/** "18 active this week": the number in ink so it stands out from its label. */
function Figure({ value, children }: { value: number; children: ReactNode }): React.JSX.Element {
  return (
    <>
      <span className="font-bold text-pb-ink tabular-nums">{value.toLocaleString()}</span>{' '}
      {children}
    </>
  );
}

export interface DashboardSummaryCardsProps {
  summary: AdminDashboardSummary | null;
  isLoading: boolean;
  /** Shows the Students card's "View students" link. Off for the Admin reviewer, who can't open
   *  User Management. */
  showStudentsLink?: boolean;
}

/**
 * @description The dashboard's top row: Students, Question bank, and Awaiting review. Replaces
 * the earlier eight separate stat cards, several of which showed the same number. One column on
 * phones, three from `md` up.
 * @param props - The summary figures (`null` if they couldn't be loaded) and the loading flag.
 */
export function DashboardSummaryCards({
  summary,
  isLoading,
  showStudentsLink = true,
}: DashboardSummaryCardsProps): React.JSX.Element {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <DashboardSkeleton key={index} minHeight={176} />
        ))}
      </div>
    );
  }

  const pending = summary?.review.pending ?? null;

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      <SummaryCard
        label="Students"
        icon="users"
        value={summary?.students.total ?? null}
        details={
          summary
            ? [
                <Figure key="active" value={summary.students.activeThisWeek}>
                  active this week
                </Figure>,
                <Figure key="roadmap" value={summary.students.withRoadmap}>
                  with an active roadmap
                </Figure>,
              ]
            : []
        }
        link={showStudentsLink ? { href: '/user-management', label: 'View students' } : undefined}
      />
      <SummaryCard
        label="Question bank"
        icon="lib"
        value={summary?.questionBank.published ?? null}
        details={
          summary
            ? [
                <Figure key="pool" value={summary.questionBank.mockExamPool}>
                  in the Mock Exam pool
                </Figure>,
                <Figure key="exams" value={summary.questionBank.mockExamsThisWeek}>
                  {summary.questionBank.mockExamsThisWeek === 1 ? 'mock exam' : 'mock exams'} taken
                  this week
                </Figure>,
              ]
            : []
        }
        link={{ href: '/content-bank', label: 'Manage content' }}
      />
      <SummaryCard
        label="Awaiting review"
        icon="plan"
        value={pending}
        badge={
          pending !== null && pending > 0 ? (
            <span className={`${PB_CHIP} ${PB_CHIP_TONE.weak}`}>Needs review</span>
          ) : (
            <span className={`${PB_CHIP} ${PB_CHIP_TONE.strong}`}>All caught up</span>
          )
        }
        details={[
          pending === 0
            ? 'No questions are waiting.'
            : 'Questions waiting for a second person to approve them before they go live.',
        ]}
        link={{ href: '/review-queue', label: 'Open review queue' }}
      />
    </div>
  );
}
