'use client';

import type { ContentBankItemDetail, ContentBankStatus } from '@topsprep/types';
import { rubricForContent } from '@topsprep/types';
import {
  InfoIcon,
  Modal,
  PencilIcon,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CHIP,
  PB_CHIP_TONE,
  PB_DIALOG_PANEL,
  PB_ICON_BUTTON,
  PB_MODAL_BACKDROP,
  PB_SPINNER,
  RubricPanel,
  TrashIcon,
  XIcon,
} from '@topsprep/ui';
import { useEffect, useState } from 'react';
import { fetchContentBankItem, updateContentBankItemStatus } from '../../../lib/content-bank-api';
import {
  QUESTION_STATUS_ACTION,
  QUESTION_STATUS_META,
  QUESTION_TYPE_LABEL,
} from '../../constants/content-bank.constant';
import {
  QuestionContentView,
  QuestionContextView,
  QuestionProse,
  QuestionSection,
} from './QuestionContentView';

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : DATE_FORMATTER.format(date);
}

export interface QuestionDetailModalProps {
  /** The question to show; `null` closes the modal. */
  itemId: string | null;
  onClose: () => void;
  /** The admin asked to delete this question; the page shows the confirmation. Omit it (Admin
   *  reviewer) to hide Delete entirely: reviewers reject questions instead of deleting them. */
  onRequestDelete?: (item: ContentBankItemDetail) => void;
  /** The admin asked to edit this (published) question; the page opens the edit form. */
  onRequestEdit?: (item: ContentBankItemDetail) => void;
  /** A status change was saved; `id` is unchanged by publishing. */
  onStatusChanged: (id: string, status: ContentBankStatus) => void;
}

/**
 * @description The View question modal: the whole question (stem, every answer key, explanation,
 * topic and who wrote it) without leaving the Content Bank page. Its footer holds the status moves
 * this admin is allowed (from the server, with the reason when one is missing, e.g. "you submitted
 * this, so another admin approves it") and Delete, which hands off to the page's confirmation.
 * Loading and failure each have their own state, with Try again.
 * @param props - Which question to show and the page's handlers.
 */
export function QuestionDetailModal({
  itemId,
  onClose,
  onRequestDelete,
  onRequestEdit,
  onStatusChanged,
}: QuestionDetailModalProps): React.JSX.Element {
  // Keep showing the last question while the modal animates closed (`itemId` is already null).
  const [shownId, setShownId] = useState(itemId);
  if (itemId && itemId !== shownId) setShownId(itemId);
  const [attempt, setAttempt] = useState(0);
  const requestKey = shownId ? `${shownId}:${attempt}` : null;
  // Results are tagged with the request they answer, so a new question or a retry starts blank
  // without resetting state, and a late response for an old question is ignored.
  const [loaded, setLoaded] = useState<{
    key: string;
    item: ContentBankItemDetail | null;
    error: string | null;
  } | null>(null);
  const [pendingStatus, setPendingStatus] = useState<ContentBankStatus | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    if (!shownId || !requestKey) return;
    const controller = new AbortController();
    fetchContentBankItem(shownId, controller.signal)
      .then((detail) => setLoaded({ key: requestKey, item: detail, error: null }))
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          item: null,
          error: caught instanceof Error ? caught.message : "Couldn't load this question.",
        });
      });
    return () => controller.abort();
  }, [shownId, requestKey]);

  const current = loaded && loaded.key === requestKey ? loaded : null;
  const item = current?.item ?? null;
  const loadError = current?.error ?? null;
  const visibleActionError =
    actionError && item && actionError.id === item.id ? actionError.message : null;

  const handleChangeStatus = async (next: ContentBankStatus): Promise<void> => {
    if (!item) return;
    setPendingStatus(next);
    setActionError(null);
    try {
      const result = await updateContentBankItemStatus(item.id, next);
      onStatusChanged(result.id, result.status);
      // Same id: reload in place. A new id (approved) reloads via `itemId` changing.
      if (result.id === item.id) setAttempt((count) => count + 1);
    } catch (caught) {
      setActionError({
        id: item.id,
        message:
          caught instanceof Error ? caught.message : "Couldn't change this question's status.",
      });
    } finally {
      setPendingStatus(null);
    }
  };

  const isLoading = shownId !== null && current === null;
  const typeLabel = item ? QUESTION_TYPE_LABEL[item.type] : '';
  const rubric = item ? rubricForContent(item.content) : null;

  return (
    <Modal
      open={itemId !== null}
      onClose={onClose}
      panelClassName={`${PB_DIALOG_PANEL} flex max-h-[calc(100dvh-2rem)] w-[min(880px,calc(100vw-2rem))] flex-col overflow-hidden`}
      backdropClassName={PB_MODAL_BACKDROP}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="question-detail-title"
        aria-busy={isLoading}
        className="flex min-h-0 flex-col"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-pb-divider px-5 py-4 sm:px-6">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 id="question-detail-title" className="text-base font-bold text-pb-ink">
              View question
            </h2>
            {item ? (
              <div className="flex flex-wrap gap-1.5">
                <span
                  className={`${PB_CHIP} ${PB_CHIP_TONE[QUESTION_STATUS_META[item.status].tone]}`}
                >
                  {QUESTION_STATUS_META[item.status].label}
                </span>
                <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>{typeLabel}</span>
                <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>
                  {item.points} {item.points === 1 ? 'point' : 'points'}
                </span>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className={`${PB_ICON_BUTTON} size-9`}
          >
            <XIcon className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {isLoading ? (
            <div className="flex flex-col gap-3" aria-label="Loading question">
              {[80, 100, 64, 92, 72].map((width, index) => (
                <div
                  key={index}
                  className="h-4 animate-pulse rounded bg-pb-surface-3"
                  style={{ width: `${width}%` }}
                />
              ))}
            </div>
          ) : loadError ? (
            <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
              <p className="text-sm font-semibold text-pb-ink">{loadError}</p>
              <p className="text-xs text-pb-muted">
                It may have been deleted, or the connection dropped.
              </p>
              <button
                type="button"
                onClick={() => setAttempt((count) => count + 1)}
                className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.secondary}`}
              >
                Try again
              </button>
            </div>
          ) : item ? (
            <div className="flex flex-col gap-5">
              <QuestionSection label="Question">
                <p className="text-[15px] leading-relaxed font-semibold whitespace-pre-line text-pb-ink">
                  {item.question}
                </p>
              </QuestionSection>
              <QuestionContextView context={item.context} />
              <QuestionContentView content={item.content} itemId={item.id} />
              <QuestionSection
                label={item.type === 'description' ? 'Model answer · explanation' : 'Explanation'}
              >
                <QuestionProse>{item.explanation}</QuestionProse>
              </QuestionSection>
              <dl className="grid gap-x-4 gap-y-2 rounded-2xl bg-pb-surface-2 px-4 py-3 text-xs sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
                <div>
                  <dt className="text-pb-muted">Topic</dt>
                  <dd className="font-semibold text-pb-ink">
                    {item.moduleCode} · {item.topic.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-pb-muted">Added</dt>
                  <dd className="text-pb-ink">{formatDate(item.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-pb-muted">Last updated</dt>
                  <dd className="text-pb-ink">{formatDate(item.lastUpdated)}</dd>
                </div>
              </dl>
              {rubric ? (
                <RubricPanel
                  rubric={rubric}
                  locked={true}
                  editable={false}
                  onLockedChange={() => {}}
                  onRubricChange={() => {}}
                />
              ) : null}
            </div>
          ) : null}
        </div>

        {item ? (
          <footer className="flex shrink-0 flex-col gap-3 border-t border-pb-divider px-5 py-4 sm:px-6">
            {item.statusNote ? (
              <p className="flex items-start gap-2 text-xs text-pb-muted">
                <InfoIcon className="mt-px size-3.5 shrink-0" />
                <span>{item.statusNote}</span>
              </p>
            ) : null}
            {onRequestEdit && item.editBlockedReason ? (
              <p className="flex items-start gap-2 text-xs text-pb-muted">
                <InfoIcon className="mt-px size-3.5 shrink-0" />
                <span>{item.editBlockedReason}</span>
              </p>
            ) : null}
            {onRequestDelete && item.deleteBlockedReason ? (
              <p className="flex items-start gap-2 text-xs text-pb-muted">
                <InfoIcon className="mt-px size-3.5 shrink-0" />
                <span>{item.deleteBlockedReason}</span>
              </p>
            ) : null}
            {visibleActionError ? (
              <p role="alert" className="text-xs font-semibold text-pb-red-600">
                {visibleActionError}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {onRequestDelete ? (
                <button
                  type="button"
                  onClick={() => onRequestDelete(item)}
                  disabled={item.deleteBlockedReason !== null || pendingStatus !== null}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.dangerOutline}`}
                >
                  <TrashIcon className="size-3.5" />
                  Delete
                </button>
              ) : null}
              {onRequestEdit && item.editBlockedReason === null ? (
                <button
                  type="button"
                  onClick={() => onRequestEdit(item)}
                  disabled={pendingStatus !== null}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary}`}
                >
                  <PencilIcon className="size-3.5" />
                  Edit
                </button>
              ) : null}
              <div className="hidden flex-1 sm:block" />
              {item.allowedStatuses.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => void handleChangeStatus(status)}
                  disabled={pendingStatus !== null}
                  aria-busy={pendingStatus === status}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${
                    status === 'published' ? PB_BUTTON_VARIANT.green : PB_BUTTON_VARIANT.secondary
                  }`}
                >
                  {pendingStatus === status ? <span className={PB_SPINNER} /> : null}
                  {QUESTION_STATUS_ACTION[status]}
                </button>
              ))}
            </div>
          </footer>
        ) : null}
      </div>
    </Modal>
  );
}
