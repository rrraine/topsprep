'use client';

import type { AdminSecurityInfo } from '@topsprep/types';
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  PASSWORD_REQUIREMENTS,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CHIP,
  PB_CHIP_TONE,
  PB_EMPTY_STATE,
  PB_FIELD_ERROR,
  PB_ICON_BUTTON,
  PB_INPUT,
  PB_LABEL,
  PB_SPINNER,
  type SecurityPasswordFormState,
} from '@topsprep/ui';
import { useState } from 'react';
import { PebbleSwitch } from './PebbleSwitch';
import { SettingsNotice } from './SettingsNotice';
import { SettingsSection } from './SettingsSection';

type Notice = { type: 'success' | 'error'; message: string } | null;

const PASSWORD_FIELDS: {
  id: keyof SecurityPasswordFormState;
  label: string;
  placeholder: string;
  autoComplete: string;
}[] = [
  {
    id: 'currentPassword',
    label: 'Current password',
    placeholder: 'Current password',
    autoComplete: 'current-password',
  },
  {
    id: 'newPassword',
    label: 'New password',
    placeholder: 'At least 8 characters',
    autoComplete: 'new-password',
  },
  {
    id: 'confirmPassword',
    label: 'Confirm new password',
    placeholder: 'Repeat new password',
    autoComplete: 'new-password',
  },
];

export interface ChangePasswordSectionProps {
  form: SecurityPasswordFormState;
  onFieldChange: (field: keyof SecurityPasswordFormState, value: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  notice: Notice;
}

/**
 * @description "Change password" (Pebble Privacy tab): three pill fields sharing one show/hide
 * button in the header, a live rules checklist, and Update password. The button stays disabled
 * until the current password is filled, every rule passes, and the confirmation matches.
 * @param props - Form values, change/submit handlers, request state, and the result notice.
 */
export function ChangePasswordSection({
  form,
  onFieldChange,
  onSubmit,
  isSubmitting,
  notice,
}: ChangePasswordSectionProps): React.JSX.Element {
  const [visible, setVisible] = useState(false);
  const toggleLabel = `${visible ? 'Hide' : 'Show'} passwords`;
  const rules = [
    ...PASSWORD_REQUIREMENTS.map((requirement) => ({
      id: requirement.id,
      label: requirement.label,
      met: requirement.test(form.newPassword),
    })),
    {
      id: 'match',
      label: 'Passwords match',
      met: form.confirmPassword.length > 0 && form.confirmPassword === form.newPassword,
    },
  ];
  const confirmMismatch =
    form.confirmPassword.length > 0 && form.confirmPassword !== form.newPassword;
  const canSubmit = form.currentPassword.length > 0 && rules.every((rule) => rule.met);

  return (
    <SettingsSection
      title="Change password"
      description="Use a password you don't use anywhere else."
      actions={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={toggleLabel}
          title={toggleLabel}
          className={`${PB_ICON_BUTTON} size-[34px] border-pb-border-strong hover:bg-pb-surface-3`}
        >
          {visible ? <EyeIcon className="size-[18px]" /> : <EyeOffIcon className="size-[18px]" />}
        </button>
      }
    >
      <div className="flex max-w-[420px] flex-col gap-5">
        {PASSWORD_FIELDS.map((field) => {
          const invalid = field.id === 'confirmPassword' && confirmMismatch;
          return (
            <div key={field.id} className="flex flex-col gap-1.5">
              <label htmlFor={field.id} className={`${PB_LABEL} font-medium text-pb-muted`}>
                {field.label}
              </label>
              <input
                id={field.id}
                type={visible ? 'text' : 'password'}
                value={form[field.id]}
                onChange={(event) => onFieldChange(field.id, event.target.value)}
                placeholder={field.placeholder}
                autoComplete={field.autoComplete}
                aria-invalid={invalid}
                aria-describedby={invalid ? 'confirm-password-error' : undefined}
                className={`${PB_INPUT} h-11 px-[18px]`}
              />
              {invalid ? (
                <p id="confirm-password-error" role="alert" className={PB_FIELD_ERROR}>
                  Passwords do not match.
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <ul
        aria-label="Password requirements"
        className="grid max-w-[420px] grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2"
      >
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-2 text-xs font-medium ${rule.met ? 'text-pb-ink' : 'text-pb-muted'}`}
          >
            <span
              aria-hidden="true"
              className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                rule.met ? 'border-pb-ink bg-pb-green-500 text-pb-ink' : 'border-pb-border-strong'
              }`}
            >
              {rule.met ? <CheckIcon className="size-2.5" /> : null}
            </span>
            {rule.label}
            <span className="sr-only">{rule.met ? '(met)' : '(not met)'}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit || isSubmitting}
          aria-busy={isSubmitting}
          className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.md} ${PB_BUTTON_VARIANT.primary}`}
        >
          {isSubmitting ? <span aria-hidden="true" className={PB_SPINNER} /> : null}
          {isSubmitting ? 'Updating…' : 'Update password'}
        </button>
        <SettingsNotice notice={notice} />
      </div>
    </SettingsSection>
  );
}

export interface TwoFactorSectionProps {
  enabled: boolean;
  available: boolean;
  onToggle: () => void;
}

/**
 * @description "Two-factor authentication": an authenticator-app row with a switch. When the
 * backend can't store 2FA yet (`available` false) the switch is disabled with a "Coming soon" chip.
 * @param props - Current state, availability, and the toggle handler.
 */
export function TwoFactorSection({
  enabled,
  available,
  onToggle,
}: TwoFactorSectionProps): React.JSX.Element {
  return (
    <SettingsSection
      title="Two-factor authentication"
      description="Add a second step when you sign in."
    >
      <div className="flex flex-wrap items-center gap-3.5 rounded-2xl border border-pb-border px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold">Authenticator app</p>
          <p className="mt-0.5 text-[11px] text-pb-muted">{enabled ? 'Enabled' : 'Not set up'}</p>
        </div>
        {available ? null : (
          <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>Coming soon</span>
        )}
        <PebbleSwitch
          checked={enabled}
          onChange={onToggle}
          label="Two-factor authentication"
          disabled={!available}
        />
      </div>
    </SettingsSection>
  );
}

export interface SessionsSectionProps {
  sessions: AdminSecurityInfo['activeSessions'];
  revokeAvailable: boolean;
  onRevoke: (sessionId: string) => void;
}

/**
 * @description "Active sessions": one row per signed-in device, with Sign out for every session
 * other than this one. Shows the dashed empty state when none are on record.
 * @param props - The sessions, whether revoking is supported yet, and the revoke handler.
 */
export function SessionsSection({
  sessions,
  revokeAvailable,
  onRevoke,
}: SessionsSectionProps): React.JSX.Element {
  return (
    <SettingsSection title="Active sessions" description="Devices signed in to your account.">
      {sessions.length === 0 ? (
        <div className={PB_EMPTY_STATE}>
          <span className="text-sm font-bold">No sessions on record</span>
          <span className="max-w-[280px] text-xs leading-relaxed text-pb-muted">
            Signed-in devices will show up here.
          </span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-pb-border px-3.5 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold">
                  {session.device}
                  {session.isCurrent ? (
                    <span className={`${PB_CHIP} ${PB_CHIP_TONE.building}`}>This device</span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-[11px] text-pb-muted">
                  {session.location} · {session.lastActiveLabel}
                </p>
              </div>
              {session.isCurrent ? null : (
                <button
                  type="button"
                  onClick={() => onRevoke(session.id)}
                  disabled={!revokeAvailable}
                  title={revokeAvailable ? undefined : 'Coming soon'}
                  className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.dangerOutline} font-bold`}
                >
                  Sign out
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </SettingsSection>
  );
}
