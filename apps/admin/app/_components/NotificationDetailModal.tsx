'use client';

import type { NotificationItem } from '@topsprep/types';
import {
  Modal,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_DIALOG_PANEL,
  PB_ICON_BUTTON,
  PB_MODAL_BACKDROP,
  XIcon,
} from '@topsprep/ui';
import { useState } from 'react';

const OCCURRED_AT_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatOccurredAt(item: NotificationItem): string {
  const date = new Date(item.occurredAt);
  return Number.isNaN(date.getTime())
    ? item.timestampLabel
    : `${OCCURRED_AT_FORMATTER.format(date)} · ${item.timestampLabel}`;
}

export interface NotificationDetailModalProps {
  /** The notification to show; `null` closes the modal. */
  item: NotificationItem | null;
  onClose: () => void;
}

/**
 * @description One notification's full message, opened from the header bell. The bell's list
 * shortens long messages; this shows all of it (line breaks kept) with the exact time. It never
 * navigates: the admin reads the message where they are and closes it.
 * @param props - The notification and the close handler.
 */
export function NotificationDetailModal({
  item,
  onClose,
}: NotificationDetailModalProps): React.JSX.Element {
  // Keep showing the last notification while the modal animates closed (`item` is already null).
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);

  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      panelClassName={`${PB_DIALOG_PANEL} flex max-h-[calc(100dvh-2rem)] w-[min(480px,calc(100vw-2rem))] flex-col overflow-hidden`}
      backdropClassName={PB_MODAL_BACKDROP}
    >
      {shown ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-detail-title"
          className="flex min-h-0 flex-col"
        >
          <header className="flex shrink-0 items-start justify-between gap-3 px-6 pt-6 pb-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h2
                id="notification-detail-title"
                className="text-base leading-snug font-bold text-pb-ink"
              >
                {shown.title}
              </h2>
              <p className="text-xs text-pb-muted">{formatOccurredAt(shown)}</p>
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
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-2">
            <p className="text-sm leading-relaxed break-words whitespace-pre-line text-pb-ink">
              {shown.description || 'No further details.'}
            </p>
          </div>
          <footer className="flex shrink-0 justify-end px-6 pt-3 pb-6">
            <button
              type="button"
              onClick={onClose}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.primary}`}
              autoFocus
            >
              Close
            </button>
          </footer>
        </div>
      ) : null}
    </Modal>
  );
}
