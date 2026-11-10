'use client';

import type {
  CreateContentBankItemInput,
  ReviewQueueItem,
  SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { AddQuestionModal, InfoIcon, PbGuidedTour, useToast } from '@topsprep/ui';
import { useEffect, useState } from 'react';
import { fetchSyllabusTaxonomy } from '../../lib/content-bank-api';
import { useAdminGuidedTour } from '../../lib/hooks/use-admin-guided-tour';
import { useReviewQueue, useReviewQueueActions } from '../../lib/hooks/use-review-queue';
import { REVIEW_QUEUE_USES_SAMPLE_DATA } from '../../lib/review-queue-api';
import { AdminShell } from '../_components/AdminShell';
import { REVIEW_QUEUE_TABS, type ReviewQueueTabId } from '../constants/review-queue.constant';
import { ActivityHistory } from './_components/ActivityHistory';
import { ActivitySummaryCard } from './_components/ActivitySummaryCard';
import { RejectQuestionModal } from './_components/RejectQuestionModal';
import { ReviewItemModal, type ReviewItemPendingAction } from './_components/ReviewItemModal';
import { personLabel, ReviewQueueList } from './_components/ReviewQueueList';

/** @description The question in the shape the Add Question form pre-fills from, for Edit. */
function toEditInput(item: ReviewQueueItem): CreateContentBankItemInput {
  const { content } = item;
  return {
    question: item.question,
    context: item.context ?? null,
    topic: item.topic.name,
    topicId: item.topic.id,
    type: item.type,
    // Hidden in edit mode: an edit never changes where the question is in review.
    status: item.status === 'under-review' ? 'under-review' : 'draft',
    aiExplanationText: item.explanation,
    ...(content.type === 'multiple-choice'
      ? { options: content.options, correctAnswer: content.answer }
      : content.type === 'short-answer'
        ? { shortAnswer: content.shortAnswer }
        : content.type === 'description'
          ? { description: content.description }
          : {
              criticalThinking: content.criticalThinking,
              criticalThinkingScore: content.criticalThinkingScore,
            }),
  };
}

const errorMessage = (caught: unknown, fallback: string): string =>
  caught instanceof Error ? caught.message : fallback;

/**
 * Review queue, for Admins and Admin reviewers: questions on their way to going live.
 * - **To review:** under review and written by someone else, oldest first.
 * - **My questions:** the viewer's own questions in any status, including ones sent back.
 * - **Rejected:** sent back with a reason, waiting for their author.
 * - **Activity:** this week's numbers, then the full history with filters.
 *
 * A question opens in a pop-up with the actions the server allows: Approve & publish (never your
 * own question, nor one you edited last), Reject with a reason, Edit, Send for review. Reject and
 * Edit open their own pop-up in its place, and Cancel goes back to the question.
 *
 * Runs on sample data until the review-queue API ships (`REVIEW_QUEUE_USES_SAMPLE_DATA`).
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
  const openItem = tab === 'activity' ? null : (items.find((item) => item.id === openId) ?? null);
  const counts = queue.data?.counts;
  const activeTab = REVIEW_QUEUE_TABS.find((entry) => entry.id === tab) ?? REVIEW_QUEUE_TABS[0]!;

  const openQuestion = (item: ReviewQueueItem): void => {
    setActionError(null);
    setOpenId(item.id);
  };

  const runAction = async (
    kind: Exclude<ReviewItemPendingAction, null>,
    item: ReviewQueueItem,
  ): Promise<void> => {
    setPendingAction(kind);
    setActionError(null);
    try {
      if (kind === 'approve') {
        await actions.approve.mutateAsync(item.id);
        setOpenId(null);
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

  // Reject and Edit take the place of the question pop-up (one pop-up at a time, since each
  // closes on Escape), and Cancel brings the question back.
  const startReject = (item: ReviewQueueItem): void => {
    setOpenId(null);
    setRejecting(item);
  };
  const cancelReject = (): void => {
    if (rejecting) setOpenId(rejecting.id);
    setRejecting(null);
  };
  const confirmReject = async (reason: string): Promise<void> => {
    if (!rejecting) return;
    await actions.reject.mutateAsync({ id: rejecting.id, reason });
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
    setOpenId(null);
    setEditing(item);
  };
  const cancelEdit = (): void => {
    if (editing) setOpenId(editing.id);
    setEditing(null);
  };
  const saveEdit = async (input: CreateContentBankItemInput): Promise<void> => {
    if (!editing) return;
    try {
      await actions.update.mutateAsync({ id: editing.id, input });
      toast.success('Changes saved. Someone else will need to approve this question.');
      setOpenId(editing.id);
      setEditing(null);
    } catch (caught) {
      toast.error(errorMessage(caught, "Couldn't save your changes."));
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
        {REVIEW_QUEUE_USES_SAMPLE_DATA ? (
          <p className="flex items-start gap-2 rounded-2xl border border-pb-border bg-pb-surface px-4 py-3 text-xs text-pb-muted">
            <InfoIcon className="mt-px size-3.5 shrink-0" />
            <span>
              <span className="font-semibold text-pb-ink">Preview with sample questions.</span> The
              review service isn&apos;t connected yet, so changes here aren&apos;t saved and reset
              when you reload the page.
            </span>
          </p>
        ) : null}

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
                onClick={() => setTab(entry.id)}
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

      <ReviewItemModal
        item={openItem}
        onClose={() => setOpenId(null)}
        onApprove={(item) => void runAction('approve', item)}
        onSubmit={(item) => void runAction('submit', item)}
        onReject={startReject}
        onEdit={startEdit}
        pendingAction={pendingAction}
        actionError={actionError}
      />

      <RejectQuestionModal target={rejecting} onCancel={cancelReject} onConfirm={confirmReject} />

      <AddQuestionModal
        open={editing !== null}
        onClose={cancelEdit}
        onSubmit={saveEdit}
        taxonomy={taxonomy}
        initialValues={editing ? toEditInput(editing) : undefined}
        mode="edit"
      />

      <PbGuidedTour steps={tour.steps} open={tour.open} onClose={tour.close} />
    </AdminShell>
  );
}
