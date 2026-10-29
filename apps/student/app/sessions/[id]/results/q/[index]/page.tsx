'use client';

import { PbBadge, PbButton, PebbleStudentShell } from '@topsprep/ui';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { LIBRARY_QUESTION_TYPE_LABEL } from '../../../../../constants/library.constant';
import { useSessionResult } from '../../../../../../lib/hooks/use-session-result';
import { useStudentShellProps } from '../../../../../../lib/hooks/use-student-shell';

/**
 * @description The Results page's read-only step-through (Standards §6.18 "Read-only question
 * view"). TODO(design): the handoff asks to reuse the live Zen/Mock question templates
 * (MCQ option grid, diagram canvas, code editor) in a locked state — those templates are driven
 * by the live session hook (`useAdaptivePracticeSession`) and the full `StudentPracticeItem`
 * shape (answer options, rubric, starter code), none of which a finished session still has
 * loaded. Doing that properly means a new "full item detail for a past response" endpoint, which
 * is more than this pass covers. This instead renders the same answer/correct/why detail the
 * Results Questions card already has, as a single read-only card, with the same "Read-only · Qn
 * of N" header, Previous/Next within the current filtered/sorted order, and a Back to results
 * link that preserves the filter/sort/page it came from.
 */
export default function SessionResultQuestionPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string; index: string }>();
  const searchParams = useSearchParams();
  const sessionId = params.id;
  const currentIndex = Number(params.index);
  const filter = searchParams.get('filter') ?? 'all';
  const sort = searchParams.get('sort') ?? 'order';
  const page = searchParams.get('page') ?? '1';

  const shellProps = useStudentShellProps('progress');
  const { data, error, isLoading } = useSessionResult(sessionId);

  const backHref = `/sessions/${sessionId}/results?filter=${filter}&sort=${sort}&page=${page}`;

  if (isLoading) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="py-16 text-center text-[13px] text-pb-muted">Loading…</div>
      </PebbleStudentShell>
    );
  }

  if (error || !data) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">Couldn&apos;t load this question.</p>
          <PbButton variant="secondary" onClick={() => router.push(backHref)}>
            Back to results
          </PbButton>
        </div>
      </PebbleStudentShell>
    );
  }

  const orderedIds =
    sort === 'type'
      ? [...data.items].sort((a, b) => a.type.localeCompare(b.type)).map((item) => item.index)
      : data.items.map((item) => item.index);
  const visibleIds =
    filter === 'all'
      ? orderedIds
      : data.items.filter((item) => item.status === filter).map((item) => item.index);
  const navOrder =
    sort === 'type' ? orderedIds.filter((id) => visibleIds.includes(id)) : visibleIds;

  const item = data.items.find((candidate) => candidate.index === currentIndex);
  const positionInNav = navOrder.indexOf(currentIndex);

  function goTo(index: number): void {
    router.push(
      `/sessions/${sessionId}/results/q/${index}?filter=${filter}&sort=${sort}&page=${page}`,
    );
  }

  if (!item) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">
            That question isn&apos;t in this session.
          </p>
          <PbButton variant="secondary" onClick={() => router.push(backHref)}>
            Back to results
          </PbButton>
        </div>
      </PebbleStudentShell>
    );
  }

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="mx-auto flex max-w-[720px] flex-col gap-5 pt-4 pb-10">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-pb-surface-3 px-3 py-1.5 text-[12px] font-semibold text-pb-ink">
            Read-only · Q{positionInNav + 1} of {navOrder.length}
          </span>
          <button
            type="button"
            onClick={() => router.push(backHref)}
            className="text-[13px] font-semibold text-pb-ink underline decoration-[0.5px] underline-offset-[3px] hover:text-pb-green-700"
          >
            Back to results
          </button>
        </div>

        <div className="flex flex-col gap-4 rounded-[24px] border border-pb-border bg-pb-surface p-7">
          <div className="flex items-center gap-2">
            <PbBadge tone="neutral">{LIBRARY_QUESTION_TYPE_LABEL[item.type]}</PbBadge>
            <PbBadge
              tone={
                item.status === 'right' ? 'strong' : item.status === 'wrong' ? 'weak' : 'neutral'
              }
            >
              {item.status === 'right'
                ? 'Correct'
                : item.status === 'wrong'
                  ? 'Wrong'
                  : 'Self-check'}
            </PbBadge>
          </div>

          <p className="text-[18px] font-bold leading-[1.45] text-pb-ink">{item.questionText}</p>

          <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2.5 border-t border-pb-divider pt-4 text-[13px] leading-[1.6]">
            <span
              className={`font-semibold ${item.status === 'wrong' ? 'text-pb-red-700' : 'text-pb-ink'}`}
            >
              Your answer
            </span>
            <span className="text-pb-ink">{item.yourAnswer}</span>
            <span className="font-semibold text-pb-green-700">Correct</span>
            <span className="text-pb-ink">{item.correctAnswer || '—'}</span>
            <span className="font-semibold text-pb-ink">Why</span>
            <span className="text-pb-muted">{item.why}</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <PbButton
            variant="secondary"
            disabled={positionInNav <= 0}
            onClick={() => goTo(navOrder[positionInNav - 1]!)}
          >
            Previous
          </PbButton>
          <PbButton
            disabled={positionInNav >= navOrder.length - 1}
            onClick={() => goTo(navOrder[positionInNav + 1]!)}
          >
            Next
          </PbButton>
        </div>
      </div>
    </PebbleStudentShell>
  );
}
