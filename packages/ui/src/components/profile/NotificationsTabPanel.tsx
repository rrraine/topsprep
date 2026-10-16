import type { AdminNotificationPreference } from '@topsprep/types';
import { Toggle } from '../Toggle';
import { DashboardEmptyState } from '../dashboard/DashboardEmptyState';

export interface NotificationsTabPanelProps {
  preferences: AdminNotificationPreference[];
  onTogglePreference: (id: string) => void;
  onSave: () => void;
  isSaving?: boolean;
  saveNotice?: { type: 'success' | 'error'; message: string } | null;
  /** `false` disables every toggle and Save, with a "Coming soon" note — for a host whose backend
   *  can't store preferences yet. Defaults to `true`. */
  available?: boolean;
}

/**
 * @description Notifications tab: one toggle row per email-notification event, followed by a Save
 * Preferences button. Falls back to `DashboardEmptyState` when `preferences` is empty (the
 * notification-settings endpoint hasn't shipped real rows yet), matching the empty-state pattern
 * used on the dashboard's KPI/chart cards.
 * @param props - The preference rows, their toggle/save handlers, and optional save feedback.
 */
export function NotificationsTabPanel({
  preferences,
  onTogglePreference,
  onSave,
  isSaving = false,
  saveNotice = null,
  available = true,
}: NotificationsTabPanelProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1 p-5 sm:p-6">
      <p className="pb-2 text-xs text-[#99a1af]">
        Choose which events trigger email notifications.
      </p>

      {preferences.length === 0 ? (
        <DashboardEmptyState message="No notification settings available yet." minHeight={120} />
      ) : (
        <ul>
          {preferences.map((preference) => (
            <li
              key={preference.id}
              className="flex items-center justify-between gap-4 border-b border-[#f3f4f6] py-3 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1e2939]">{preference.label}</p>
                <p className="pt-0.5 text-xs text-[#99a1af]">{preference.description}</p>
              </div>
              <Toggle
                checked={preference.enabled}
                onChange={() => onTogglePreference(preference.id)}
                label={preference.label}
                disabled={!available}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col items-start gap-2 pt-4">
        <button
          type="button"
          onClick={onSave}
          disabled={!available || isSaving || preferences.length === 0}
          className="h-8 rounded-lg bg-[#f5b731] px-3 text-xs font-medium text-[#101828] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? 'Saving…' : 'Save Preferences'}
        </button>
        {available ? null : (
          <p className="text-xs text-[#99a1af]">
            Notification settings are coming soon — they can&apos;t be saved yet.
          </p>
        )}
        {saveNotice ? (
          <p
            className={`text-xs ${saveNotice.type === 'success' ? 'text-[#16a34a]' : 'text-[#ef4444]'}`}
          >
            {saveNotice.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
