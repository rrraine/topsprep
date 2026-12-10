'use client';

import type { ContentBankItemDetail } from '@topsprep/types';
import {
  EXAM_DEFAULT_ZOOM,
  MockExamQuestion,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CHIP,
  PB_CHIP_TONE,
  PencilIcon,
  toExamQuestionView,
} from '@topsprep/ui';
import { useMemo } from 'react';
import { QUESTION_STATUS_META } from '../../../constants/content-bank.constant';

export interface PreviewExamCardProps {
  detail: ContentBankItemDetail;
  /** 1-based position in the list, shown in the card's number tile like a paper position. */
  number: number;
  /** The admin pressed Edit. Omit to hide the button. */
  onEdit?: () => void;
}

const NO_OP = (): void => undefined;

/**
 * @description View mode of the Preview page: the question drawn by the real Mock Exam question
 * panel, locked, so what the admin sees is what a student sees. Status and Edit sit above it.
 */
export function PreviewExamCard({
  detail,
  number,
  onEdit,
}: PreviewExamCardProps): React.JSX.Element {
  const question = useMemo(() => toExamQuestionView(detail), [detail]);
  const status = QUESTION_STATUS_META[detail.status];

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <span className={`${PB_CHIP} ${PB_CHIP_TONE[status.tone]}`}>{status.label}</span>
        <span className="text-xs text-pb-muted">
          {detail.moduleCode} · {detail.topic.name}
        </span>
        <div className="flex-1" />
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
          >
            <PencilIcon className="size-3.5" />
            Edit
          </button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-pb-border bg-pb-bg p-4">
        <MockExamQuestion
          key={detail.id}
          question={question}
          number={number}
          value=""
          onChange={NO_OP}
          saveState="idle"
          flagged={false}
          onToggleFlag={NO_OP}
          zoomLevel={EXAM_DEFAULT_ZOOM}
          readOnly
        />
      </div>
    </div>
  );
}
