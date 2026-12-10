'use client';

import type {
  CreateContentBankItemInput,
  ReviewQueueItem,
  StaticRubricCriterion,
  SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { isRubricCustomized } from '@topsprep/types';
import { AddQuestionModal, PbGuidedTour, useToast } from '@topsprep/ui';
import { useEffect, useRef, useState } from 'react';
import { fetchSyllabusTaxonomy, uploadContentBankContextImage } from '../../lib/content-bank-api';
import { useAdminGuidedTour } from '../../lib/hooks/use-admin-guided-tour';
import { useReviewQueue, useReviewQueueActions } from '../../lib/hooks/use-review-queue';
import { toEditInput } from '../../lib/to-edit-input';
import { AdminShell } from '../_components/AdminShell';
import { REVIEW_QUEUE_TABS, type ReviewQueueTabId } from '../constants/review-queue.constant';
import { ActivityHistory } from './_components/ActivityHistory';
import { ActivitySummaryCard } from './_components/ActivitySummaryCard';
import { RejectQuestionModal } from './_components/RejectQuestionModal';
import { ReviewItemPanel, type ReviewItemPendingAction } from './_components/ReviewItemPanel';
import { personLabel, ReviewQueueList } from './_components/ReviewQueueList';

const errorMessage = (caught: unknown, fallback: string): string =>
  caught instanceof Error ? caught.message : fallback;

/**
 * Review queue, for Admins and Admin reviewers: questions on their way to going live.
 * - **To review:** under review and written by someone else, oldest first.
 * - **My questions:** the viewer's own questions in any status, including ones sent back.
 * - **Rejected:** sent back with a reason, waiting for their author.
 * - **Activity:** this week's numbers, then the full history with filters.
 *
 * A question opens on the page, under the tabs and in place of the list, with the actions the
 * server allows: Approve & publish (never your own question, nor one you edited last), Reject with
 * a reason, Edit, Send for review. Previous / Next step through the list without going back to it,
 * and approving or rejecting in To review moves on to the next question. Reject and Edit open a
 * pop-up over the question; Cancel leaves the question as it was.
 */
export default function ReviewQueuePage(): React.JSX.Element {
  const toast = useToast();
  const tour = useAdminGuidedTour('review-queue');
  const [tab, setTab] = useState<ReviewQueueTabId>('to-review');
  const listView = tab === 'activity' ? 'to-review' : tab;
  // The Activity tab still needs the lists' counts for the tab labels.
  const queue = useReviewQueue(listView);
  const actions = useReviewQueueActions();

  const [openId, setOpenId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<ReviewQueueItem | null>(null);
  const [editing, setEditing] = useState<ReviewQueueItem | null>(null);
  const [pendingAction, setPendingAction] = useState<ReviewItemPendingAction>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [taxonomy, setTaxonomy] = useState<SyllabusTaxonomyDomain[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchSyllabusTaxonomy(controller.signal).then(setTaxonomy);
    return () => controller.abort();
  }, []);

  const items = queue.data?.items ?? [];
  const openIndex = tab === 'activity' ? -1 : items.findIndex((item) => item.id === openId);
  const openItem = openIndex === -1 ? null : items[openIndex]!;
  const counts = queue.data?.counts;
  const activeTab = REVIEW_QUEUE_TABS.find((entry) => entry.id === tab) ?? REVIEW_QUEUE_TABS[0]!;

  // Each newly opened question starts at its top, not wherever the last one was scrolled to.
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (openId) panelRef.current?.scrollIntoView({ block: 'start' });
  }, [openId]);

  const openQuestion = (item: ReviewQueueItem): void => {
    setActionError(null);
    setOpenId(item.id);
  };
  const switchTab = (next: ReviewQueueTabId): void => {
    setTab(next);
    setOpenId(null);
    setActionError(null);
  };

  /** The question to show once `item` leaves the To review list (approved or rejected): the one
   *  after it, else the one before it, else back to the empty list. Other lists keep the
   *  question in place, with its new status. */
  const afterLeaving = (item: ReviewQueueItem): string | null => {
    if (tab !== 'to-review') return item.id;
    const index = items.findIndex((entry) => entry.id === item.id);
    return (items[index + 1] ?? items[index - 1])?.id ?? null;
  };

  const runAction = async (
    kind: Exclude<ReviewItemPendingAction, null>,
    item: ReviewQueueItem,
  ): Promise<void> => {
    setPendingAction(kind);
    setActionError(null);
    try {
      if (kind === 'approve') {
        const nextId = afterLeaving(item);
        await actions.approve.mutateAsync(item.id);
        setOpenId(nextId);
        toast.success('Question approved and published.');
      } else {
        await actions.submit.mutateAsync(item.id);
        toast.success('Sent for review.');
      }
    } catch (caught) {
      setActionError(errorMessage(caught, "Couldn't save that change."));
    } finally {
      setPendingAction(null);
    }
  };

  // Reject and Edit open a pop-up over the open question; Cancel just closes it.
  const startReject = (item: ReviewQueueItem): void => {
    setRejecting(item);
  };
  const cancelReject = (): void => {
    setRejecting(null);
  };
  const confirmReject = async (reason: string): Promise<void> => {
    if (!rejecting) return;
    const nextId = afterLeaving(rejecting);
    await actions.reject.mutateAsync({ id: rejecting.id, reason });
    setOpenId(nextId);
    toast.success(
      rejecting.submittedBy
        ? `Question rejected. ${personLabel(rejecting.submittedBy)} can now see your reason.`
        : 'Question rejected. Your reason stays with it.',
    );
    setRejecting(null);
  };

  const startEdit = (item: ReviewQueueItem): void => {
    if (taxonomy.length === 0) {
      toast.error("Couldn't load the syllabus topics, so this question can't be edited right now.");
      return;
    }
    setEditing(item);
  };
  const cancelEdit = (): void => {
    setEditing(null);
  };
  const saveEdit = async (input: CreateContentBankItemInput): Promise<void> => {
    if (!editing) return;
    try {
      await actions.update.mutateAsync({ id: editing.id, input });
      toast.success('Changes saved. Someone else will need to approve this question.');
      setEditing(null);
    } catch (caught) {
      toast.error(errorMessage(caught, "Couldn't save your changes."));
    }
  };

  // Rubric-only save from the open question itself (To review/My questions only — Rejected is
  // preview-only, see `canEditRubric` below). Reuses the same full-replace `update` mutation the
  // Edit flow uses — there's no narrower endpoint — so this carries the same `lastEditedBy` side
  // effect as any other edit (the saver can no longer approve this item afterward).
  const saveRubric = async (
    item: ReviewQueueItem,
    rubric: StaticRubricCriterion[],
  ): Promise<void> => {
    const input = toEditInput(item, item.status === 'under-review' ? 'under-review' : 'draft');
    // An unmodified default stays unstored (`rubric: undefined`), matching the Add/Edit Question
    // modal's own convention, so the question keeps tracking the live default if it ever changes.
    const rubricField = isRubricCustomized(rubric) ? rubric : undefined;
    if (input.type === 'description' && input.description) {
      input.description = { ...input.description, rubric: rubricField };
    } else if (input.type === 'critical-thinking' && input.criticalThinking) {
      input.criticalThinking = { ...input.criticalThinking, rubric: rubricField };
    }
    try {
      await actions.update.mutateAsync({ id: item.id, input });
      toast.success('Rubric saved. Someone else will need to approve this question.');
    } catch (caught) {
      toast.error(errorMessage(caught, "Couldn't save the rubric."));
      throw caught;
    }
  };

  return (
    <AdminShell
      activeNavId="review-queue"
      title="Review queue"
      description="Check questions before they go live. Nobody approves their own question or their own edits."
      onHelpClick={tour.start}
    >
      <div className="flex flex-col gap-5">
        <div
          id="rq-tabs"
          role="tablist"
          aria-label="Review queue"
          className="grid w-full grid-cols-2 gap-1 rounded-[22px] border border-pb-border bg-pb-surface p-1 sm:flex sm:w-fit sm:rounded-full"
        >
          {REVIEW_QUEUE_TABS.map((entry) => {
            const selected = entry.id === tab;
            const count = entry.id === 'activity' ? null : counts?.[entry.id];
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => switchTab(entry.id)}
                className={`pb-hit flex h-9 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors duration-200 ${
                  selected ? 'bg-pb-ink text-pb-surface' : 'text-pb-ink hover:bg-pb-surface-3'
                }`}
              >
                {entry.label}
                {typeof count === 'number' ? (
                  <span
                    className={`min-w-5 rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                      selected
                        ? 'bg-pb-surface/20 text-pb-surface'
                        : 'bg-pb-surface-3 text-pb-muted'
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {tab === 'activity' ? (
          <div id="rq-list" className="flex flex-col gap-5" role="tabpanel" aria-label="Activity">
            <ActivitySummaryCard />
            <ActivityHistory />
          </div>
        ) : openItem ? (
          <div
            id="rq-list"
            ref={panelRef}
            className="scroll-mt-6"
            role="tabpanel"
            aria-label={activeTab.label}
          >
            <ReviewItemPanel
              item={openItem}
              position={openIndex + 1}
              total={items.length}
              onBack={() => setOpenId(null)}
              onPrevious={openIndex > 0 ? () => openQuestion(items[openIndex - 1]!) : null}
              onNext={
                openIndex < items.length - 1 ? () => openQuestion(items[openIndex + 1]!) : null
              }
              onApprove={(item) => void runAction('approve', item)}
              onSubmit={(item) => void runAction('submit', item)}
              onReject={startReject}
              onEdit={startEdit}
              pendingAction={pendingAction}
              actionError={actionError}
              canEditRubric={tab === 'to-review' || tab === 'mine'}
              onSaveRubric={saveRubric}
            />
          </div>
        ) : (
          <div
            id="rq-list"
            className="flex flex-col gap-3"
            role="tabpanel"
            aria-label={activeTab.label}
          >
            <p className="text-xs text-pb-muted">{activeTab.hint}</p>
            <ReviewQueueList
              items={items}
              isLoading={queue.isPending}
              hasError={queue.isError}
              onRetry={() => void queue.refetch()}
              emptyMessage={activeTab.empty}
              onOpen={openQuestion}
            />
          </div>
        )}
      </div>

      <RejectQuestionModal target={rejecting} onCancel={cancelReject} onConfirm={confirmReject} />

      <AddQuestionModal
        open={editing !== null}
        onClose={cancelEdit}
        onSubmit={saveEdit}
        taxonomy={taxonomy}
        initialValues={
          editing
            ? toEditInput(editing, editing.status === 'under-review' ? 'under-review' : 'draft')
            : undefined
        }
        mode="edit"
        onUploadContextImage={uploadContentBankContextImage}
      />

      <PbGuidedTour steps={tour.steps} open={tour.open} onClose={tour.close} />
    </AdminShell>
  );
}
