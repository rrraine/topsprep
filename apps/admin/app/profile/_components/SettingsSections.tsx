'use client';

import type { AdminNotificationPreference } from '@topsprep/types';
import {
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_EMPTY_STATE,
  PB_SPINNER,
} from '@topsprep/ui';
import { useTheme } from '../../../lib/theme';
import { PebbleSwitch } from './PebbleSwitch';
import { SettingsNotice } from './SettingsNotice';
import { SettingsSection } from './SettingsSection';

export interface NotificationPreferencesSectionProps {
  preferences: AdminNotificationPreference[];
  onToggle: (id: string) => void;
  onSave: () => void;
  isSaving: boolean;
  notice: { type: 'success' | 'error'; message: string } | null;
  /** `false` disables the switches and Save until the backend can store preferences. */
  available: boolean;
}

/**
 * @description "Notifications" (Pebble Settings tab): one switch per email event, then Save.
 * Switches change locally; Save persists them (the page rolls back on failure).
 * @param props - Preference rows, toggle/save handlers, request state, and availability.
 */
export function NotificationPreferencesSection({
  preferences,
  onToggle,
  onSave,
  isSaving,
  notice,
  available,
}: NotificationPreferencesSectionProps): React.JSX.Element {
  return (
    <SettingsSection title="Notifications" description="Choose what Pebble emails you about.">
      {preferences.length === 0 ? (
        <div className={PB_EMPTY_STATE}>
          <span className="text-sm font-bold">No notification settings yet</span>
          <span className="max-w-[280px] text-xs leading-relaxed text-pb-muted">
            Your email preferences will show up here.
          </span>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {preferences.map((preference) => (
            <li key={preference.id} className="flex items-center gap-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold">{preference.label}</p>
                <p className="mt-0.5 text-[11px] text-pb-muted">{preference.description}</p>
              </div>
              <PebbleSwitch
                checked={preference.enabled}
                onChange={() => onToggle(preference.id)}
                label={preference.label}
                disabled={!available}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSave}
          disabled={!available || isSaving || preferences.length === 0}
          aria-busy={isSaving}
          className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary} font-bold`}
        >
          {isSaving ? <span aria-hidden="true" className={PB_SPINNER} /> : null}
          {isSaving ? 'Saving…' : 'Save preferences'}
        </button>
        {available ? null : (
          <p className="text-xs text-pb-muted">
            Notification settings are coming soon. They can&apos;t be saved yet.
          </p>
        )}
        <SettingsNotice notice={notice} />
      </div>
    </SettingsSection>
  );
}

/**
 * @description "Dark mode" switch. Applies right away and is saved on this device
 * (`localStorage`), so it's not part of any server save.
 */
export function AppearanceSection(): React.JSX.Element {
  const { isDark, setDark } = useTheme();
  return (
    <SettingsSection title="Appearance">
      <div className="flex items-center gap-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold">Dark mode</p>
          <p className="mt-0.5 text-[11px] text-pb-muted">
            Easier on the eyes for late-night reviews. Saved on this device.
          </p>
        </div>
        <PebbleSwitch checked={isDark} onChange={() => setDark(!isDark)} label="Dark mode" />
      </div>
    </SettingsSection>
  );
}
