'use client';

import type { NotificationIconKind, NotificationItem } from '@topsprep/types';
import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { BellIcon } from '../icons/BellIcon';
import { CalendarIcon } from '../icons/CalendarIcon';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { DatabaseIcon } from '../icons/DatabaseIcon';
import { ExclamationTriangleIcon } from '../icons/ExclamationTriangleIcon';
import { FlameIcon } from '../icons/FlameIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { LightbulbIcon } from '../icons/LightbulbIcon';
import { UserPlusIcon } from '../icons/UserPlusIcon';

const ICON_META: Record<
  NotificationIconKind,
  { Icon: React.ComponentType<{ className?: string }>; classes: string }
> = {
  streak: { Icon: FlameIcon, classes: 'bg-[#fdecd2] text-[#b45309]' },
  countdown: { Icon: CalendarIcon, classes: 'bg-[#e3f0fb] text-[#1f5f9e]' },
  result: { Icon: CircleCheckIcon, classes: 'bg-[#e3f5e6] text-[#1f7a3d]' },
  tip: { Icon: LightbulbIcon, classes: 'bg-[#ece4fb] text-[#6d3fae]' },
  reminder: { Icon: InfoIcon, classes: 'bg-[#f3f4f6] text-[#6a7282]' },
  content: { Icon: DatabaseIcon, classes: 'bg-[#fdf3dc] text-[#8a5a24]' },
  account: { Icon: UserPlusIcon, classes: 'bg-[#e3f0fb] text-[#1f5f9e]' },
  alert: { Icon: ExclamationTriangleIcon, classes: 'bg-[#fde8e6] text-[#c0392b]' },
};

// Pebble is "calm and quiet" (Standards §1) — green is the only accent and red is reserved for
// errors/weak signals, so most kinds share a neutral `surface-3` tile instead of each getting its
// own hue like the pre-rebrand ICON_META above.
const PEBBLE_ICON_META: Record<
  NotificationIconKind,
  { Icon: React.ComponentType<{ className?: string }>; classes: string }
> = {
  streak: { Icon: FlameIcon, classes: 'bg-pb-surface-3 text-pb-ink' },
  countdown: { Icon: CalendarIcon, classes: 'bg-pb-surface-3 text-pb-ink' },
  result: { Icon: CircleCheckIcon, classes: 'bg-pb-green-100 text-pb-green-700' },
  tip: { Icon: LightbulbIcon, classes: 'bg-pb-surface-3 text-pb-ink' },
  reminder: { Icon: InfoIcon, classes: 'bg-pb-surface-3 text-pb-muted' },
  content: { Icon: DatabaseIcon, classes: 'bg-pb-surface-3 text-pb-ink' },
  account: { Icon: UserPlusIcon, classes: 'bg-pb-surface-3 text-pb-ink' },
  alert: { Icon: ExclamationTriangleIcon, classes: 'bg-pb-red-50 text-pb-red-700' },
};

export interface NotificationPanelProps {
  items: NotificationItem[];
  onMarkAllRead?: () => void;
  /** Called when a row is clicked — the app marks it read and opens its `href`, if any. */
  onItemClick?: (item: NotificationItem) => void;
  /** Set when the notifications fetch itself failed — shows a distinct message in place of the
   *  ordinary empty state, since "no notifications" and "couldn't load notifications" are
   *  different situations the panel would otherwise render identically. */
  hasError?: boolean;
  /** `'pebble'` renders the panel in Pebble tokens (Standards §6.6 popovers) for the student app.
   *  Omitted/`'legacy'` keeps the pre-rebrand look used by Admin — unchanged. */
  variant?: 'legacy' | 'pebble';
}

/**
 * @description The notification dropdown's content: a "Notifications" header with an unread
 * badge and "Mark all read" button, the list of items (or an empty/error state), and a
 * "X of Y notifications read" footer. Pure presentational content with no positioning of its own
 * — `NotificationBell` below anchors and toggles it. Split out separately so it can be reused
 * (e.g. a future full notifications page) without the bell/trigger chrome.
 * @param props - The notification items, the "mark all read" handler, and whether the fetch failed.
 */
export function NotificationPanel({
  items,
  onMarkAllRead,
  onItemClick,
  hasError = false,
  variant = 'legacy',
}: NotificationPanelProps): React.JSX.Element {
  const unreadCount = items.filter((item) => !item.isRead).length;
  const readCount = items.length - unreadCount;
  const pebble = variant === 'pebble';
  const iconMeta = pebble ? PEBBLE_ICON_META : ICON_META;

  return (
    <div
      className={
        pebble
          ? 'flex w-[min(400px,calc(100vw-2rem))] flex-col rounded-[20px] border border-pb-border bg-pb-surface'
          : 'flex w-[min(400px,calc(100vw-2rem))] flex-col rounded-2xl bg-white shadow-xl'
      }
      style={pebble ? { boxShadow: 'var(--pb-shadow-pop)' } : undefined}
    >
      <div
        className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${pebble ? 'border-pb-divider' : 'border-[#f3f4f6]'}`}
      >
        <div className="flex items-center gap-2">
          <p
            className={
              pebble
                ? 'text-[15px] font-bold text-pb-ink'
                : 'font-heading text-base font-semibold text-[#101828]'
            }
          >
            Notifications
          </p>
          {unreadCount > 0 ? (
            <span
              className={
                pebble
                  ? 'rounded-full bg-pb-red-600 px-2 py-0.5 text-[10px] font-bold text-pb-surface'
                  : 'rounded-full bg-[#ef4444] px-2 py-0.5 text-[10px] font-bold text-white'
              }
            >
              {unreadCount} new
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
          className={
            pebble
              ? 'text-[12px] font-semibold text-pb-green-700 hover:underline disabled:cursor-default disabled:text-pb-faint disabled:no-underline'
              : 'text-xs font-semibold text-[#b45309] hover:underline disabled:cursor-default disabled:text-[#c4c8cf] disabled:no-underline'
          }
        >
          Mark all read
        </button>
      </div>

      <div className="flex max-h-96 flex-col overflow-y-auto">
        {hasError ? (
          <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
            <p
              className={
                pebble
                  ? 'text-[13px] font-bold text-pb-ink'
                  : 'text-sm font-semibold text-[#101828]'
              }
            >
              Couldn&apos;t load notifications
            </p>
            <p className={pebble ? 'text-[12px] text-pb-muted' : 'text-xs text-[#99a1af]'}>
              Please try again later.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
            <p
              className={
                pebble
                  ? 'text-[13px] font-bold text-pb-ink'
                  : 'text-sm font-semibold text-[#101828]'
              }
            >
              No notifications yet
            </p>
            <p className={pebble ? 'text-[12px] text-pb-muted' : 'text-xs text-[#99a1af]'}>
              We&apos;ll let you know when there&apos;s something new.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const { Icon, classes } = iconMeta[item.icon] ?? iconMeta.reminder;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onItemClick?.(item)}
                className={
                  pebble
                    ? `flex w-full gap-3 border-b border-pb-divider px-5 py-3.5 text-left transition-colors last:border-b-0 hover:bg-pb-surface-2 focus-visible:bg-pb-surface-2 focus-visible:outline-none ${item.isRead ? '' : 'bg-pb-green-50'}`
                    : `flex w-full gap-3 border-b border-[#f3f4f6] px-5 py-3.5 text-left transition-colors last:border-b-0 hover:bg-[#faf8f5] focus-visible:bg-[#faf8f5] focus-visible:outline-none ${item.isRead ? '' : 'bg-[#fffbf2]'}`
                }
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full ${classes}`}
                >
                  <Icon className="size-4" />
                </span>

                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-start justify-between gap-2">
                    <span
                      className={
                        pebble
                          ? `text-[13px] text-pb-ink ${item.isRead ? 'font-medium' : 'font-bold'}`
                          : `text-sm text-[#101828] ${item.isRead ? 'font-medium' : 'font-semibold'}`
                      }
                    >
                      {item.title}
                    </span>
                    <span
                      className={
                        pebble
                          ? 'shrink-0 text-[11px] text-pb-muted'
                          : 'shrink-0 text-[11px] text-[#99a1af]'
                      }
                    >
                      {item.timestampLabel}
                    </span>
                  </span>
                  <span
                    className={
                      pebble
                        ? 'text-[12px] leading-relaxed text-pb-muted'
                        : 'text-xs leading-relaxed text-[#6a7282]'
                    }
                  >
                    {item.description}
                  </span>
                </span>

                {!item.isRead ? (
                  <span
                    className={
                      pebble
                        ? 'mt-1 size-2 shrink-0 rounded-full bg-pb-green-500'
                        : 'mt-1 size-2 shrink-0 rounded-full bg-gold'
                    }
                    aria-label="Unread"
                  />
                ) : null}
              </button>
            );
          })
        )}
      </div>

      <div className={`border-t px-5 py-3 ${pebble ? 'border-pb-divider' : 'border-[#f3f4f6]'}`}>
        <p
          className={
            pebble ? 'text-center text-[12px] text-pb-muted' : 'text-center text-xs text-[#99a1af]'
          }
        >
          {readCount} of {items.length} notifications read
        </p>
      </div>
    </div>
  );
}

/** Matches the panel's `w-[min(400px,calc(100vw-2rem))]`. */
const PANEL_MAX_WIDTH_PX = 400;
const VIEWPORT_GUTTER_PX = 16;

/**
 * @description How far right (px, ≥ 0) to move the panel from its default right-aligned spot so
 * its left edge stays inside the viewport's 16px gutter.
 * @param bell - The bell's wrapper, which the panel is positioned against.
 */
function panelShiftFor(bell: HTMLElement | null): number {
  if (!bell || typeof window === 'undefined') return 0;
  const viewportWidth = document.documentElement.clientWidth;
  const panelWidth = Math.min(PANEL_MAX_WIDTH_PX, viewportWidth - 2 * VIEWPORT_GUTTER_PX);
  const { right } = bell.getBoundingClientRect();
  const left = right - panelWidth;
  if (left >= VIEWPORT_GUTTER_PX) return 0;
  return Math.min(VIEWPORT_GUTTER_PX - left, viewportWidth - VIEWPORT_GUTTER_PX - right);
}

export interface NotificationBellProps {
  items: NotificationItem[];
  onMarkAllRead?: () => void;
  /** See `NotificationPanelProps.onItemClick`. The panel closes after a click. */
  onItemClick?: (item: NotificationItem) => void;
  /** Set when the notifications fetch itself failed. See `NotificationPanelProps.hasError`. */
  hasError?: boolean;
  /**
   * `'default'` (white circle, gray icon, border) fits light page headers — Study Plan,
   * Practice Area, and the Admin dashboard. `'inverted'` (borderless, translucent, lighter icon)
   * fits dark surfaces like the Student dashboard's navy welcome card. `'pebble'` is the
   * Pebble-token trigger + dropdown (Standards §6.6) used by the rebranded student app shell.
   * Either way the same dropdown mechanics apply underneath.
   */
  variant?: 'default' | 'inverted' | 'pebble';
}

const TRIGGER_VARIANT_CLASSES: Record<NonNullable<NotificationBellProps['variant']>, string> = {
  default: 'size-10 border border-[#e5e7eb] bg-white text-[#6a7282] hover:bg-[#f9fafb]',
  inverted: 'size-10 bg-white/10 text-white hover:bg-white/20',
  // Standards §4.2: the app shell's header buttons are 48px.
  pebble: 'size-12 border border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink',
};

/**
 * @description Shared AppShell chrome: the bell icon button that opens `NotificationPanel`,
 * used identically in both the Student and Admin headers. Manages its own open/closed state and
 * dismisses on outside click, like `ColumnVisibilityPopover`/`FilterPopover`. The unread badge on
 * the bell itself is derived from `items` and hidden entirely at 0, matching the empty state
 * before either app has real notification data.
 * @param props - The notification items, the "mark all read" handler, and the trigger's visual
 * variant for the surface it sits on.
 */
export function NotificationBell({
  items,
  onMarkAllRead,
  onItemClick,
  hasError = false,
  variant = 'default',
}: NotificationBellProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  // Horizontal shift (px) applied to the right-anchored panel so it stays on screen when the bell
  // isn't at the viewport's right edge (e.g. Study Plan's header row on a phone). Measured on open.
  const [panelShift, setPanelShift] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  useClickOutside(rootRef, () => setOpen(false), open);

  const unreadCount = items.filter((item) => !item.isRead).length;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (!open) setPanelShift(panelShiftFor(rootRef.current));
          setOpen((previous) => !previous);
        }}
        aria-label={
          hasError
            ? 'Notifications (failed to load)'
            : unreadCount > 0
              ? `Notifications, ${unreadCount} unread`
              : 'Notifications'
        }
        aria-expanded={open}
        className={`relative flex shrink-0 items-center justify-center rounded-full ${TRIGGER_VARIANT_CLASSES[variant]}`}
      >
        <BellIcon className="size-[18px]" />
        {hasError ? (
          <span
            className={
              variant === 'pebble'
                ? 'absolute -top-1 -right-1 size-4 rounded-full border-2 border-pb-surface bg-pb-faint'
                : 'absolute -top-1 -right-1 size-4 rounded-full border-2 border-white bg-[#99a1af]'
            }
          />
        ) : unreadCount > 0 ? (
          <span
            className={
              variant === 'pebble'
                ? 'absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-pb-red-600 text-[10px] font-bold text-pb-surface'
                : 'absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-[#ef4444] text-[10px] font-bold text-white'
            }
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute top-[calc(100%+8px)] right-0 z-30 motion-safe:animate-[progress-fade-up_180ms_ease-out_both]"
          style={panelShift ? { right: -panelShift } : undefined}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
          }}
        >
          <NotificationPanel
            items={items}
            onMarkAllRead={onMarkAllRead}
            onItemClick={(item) => {
              setOpen(false);
              onItemClick?.(item);
            }}
            hasError={hasError}
            variant={variant === 'pebble' ? 'pebble' : 'legacy'}
          />
        </div>
      ) : null}
    </div>
  );
}
