'use client';

import type { NotificationItem } from '@topsprep/types';
import {
  BellIcon,
  PB_EMPTY_STATE,
  PB_ICON_BUTTON,
  PB_POPOVER,
  useClickOutside,
} from '@topsprep/ui';
import { useRef, useState } from 'react';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { NotificationDetailModal } from './NotificationDetailModal';

/**
 * @description The Admin header bell (Pebble shell, 48px round button), wired to
 * `useNotificationsOverview`: one shared, polled notification list across every Admin page.
 * Clicking a notification marks it read and shows its full message in `NotificationDetailModal`,
 * without navigating anywhere. The panel opens 10px under the button,
 * right-aligned, and closes on an outside click, Escape, or after picking an item. Below 640px it
 * spans the viewport width minus the 16px gutters instead.
 */
export function AdminNotificationBell(): React.JSX.Element {
  const { data, markAllRead, markItemRead, error } = useNotificationsOverview();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<NotificationItem | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  const items = data.items;
  const hasError = Boolean(error);
  const unreadCount = items.filter((item) => !item.isRead).length;
  const label = hasError
    ? 'Notifications (failed to load)'
    : unreadCount > 0
      ? `Notifications, ${unreadCount} unread`
      : 'Notifications';

  function handleItemClick(item: NotificationItem): void {
    setOpen(false);
    markItemRead(item);
    setViewing(item);
  }

  return (
    <div
      ref={rootRef}
      className="relative shrink-0 sm:relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-label={label}
        title="Notifications"
        aria-expanded={open}
        className={`${PB_ICON_BUTTON} size-11 lg:size-12`}
      >
        <BellIcon className="size-5" />
        {hasError ? (
          <span className="absolute -top-1 -right-1 size-4 rounded-full border-2 border-pb-surface bg-pb-faint" />
        ) : unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-pb-surface bg-pb-red-600 px-1 text-[10px] leading-none font-bold text-pb-surface">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className={`${PB_POPOVER} fixed inset-x-4 top-16 z-[51] p-2.5 sm:absolute sm:inset-x-auto sm:top-[calc(100%+10px)] sm:right-0 sm:w-80 motion-safe:animate-[progress-fade-up_180ms_ease-out_both]`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-pb-divider px-2.5 pt-2.5 pb-3.5">
            <span className="text-[13px] font-bold">Notifications</span>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="pb-hit text-xs font-medium text-pb-green-700 hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              Mark all as read
            </button>
          </div>

          <div className="flex max-h-96 flex-col gap-0.5 overflow-y-auto">
            {hasError ? (
              <div className={PB_EMPTY_STATE}>
                <span className="text-sm font-bold">Couldn&apos;t load notifications</span>
                <span className="text-xs text-pb-muted">Please try again later.</span>
              </div>
            ) : items.length === 0 ? (
              <div className={PB_EMPTY_STATE}>
                <span className="text-sm font-bold">You&apos;re all caught up</span>
                <span className="max-w-[280px] text-xs leading-relaxed text-pb-muted">
                  We&apos;ll let you know when there&apos;s something new.
                </span>
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className="grid w-full grid-cols-[10px_minmax(0,1fr)] gap-2.5 rounded-xl p-2.5 text-left transition-colors duration-200 hover:bg-pb-surface-3"
                >
                  <span
                    aria-label={item.isRead ? undefined : 'Unread'}
                    className={`mt-[5px] size-2 rounded-full ${item.isRead ? 'bg-pb-border' : 'bg-pb-green-500'}`}
                  />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span
                      className={`text-[13px] leading-snug ${item.isRead ? 'font-medium' : 'font-semibold'}`}
                    >
                      {item.title}
                    </span>
                    {item.description ? (
                      <span className="line-clamp-2 text-xs leading-relaxed text-pb-muted">
                        {item.description}
                      </span>
                    ) : null}
                    <span className="text-[11px] text-pb-muted">{item.timestampLabel}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}

      <NotificationDetailModal item={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
