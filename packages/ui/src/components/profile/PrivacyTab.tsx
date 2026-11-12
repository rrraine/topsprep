'use client';

import { useState } from 'react';
import { CheckIcon } from '../icons/CheckIcon';
import { PbButton } from '../pebble/PbButton';
import { PbPasswordField } from '../pebble/PbPasswordField';

export interface PrivacyTabProps {
  /** Resolves on a successful change (the host clears the fields); rejects with the on-form
   * error message (e.g. "Current password is incorrect."). */
  onUpdatePassword: (values: { currentPassword: string; newPassword: string }) => Promise<void>;
  /** `false` for a Google-only account: the card becomes "Set a password" (no current-password
   * field) and submits through `onSetPassword`. Defaults to `true`. */
  hasPassword?: boolean;
  /** Same contract as `onUpdatePassword`, for a first password. Required when `hasPassword` is false. */
  onSetPassword?: (newPassword: string) => Promise<void>;
}

const RULES: Array<{ label: string; test: (value: string) => boolean }> = [
  { label: '8+ characters', test: (value) => value.length >= 8 },
  { label: 'A number', test: (value) => /\d/.test(value) },
  { label: 'An uppercase letter', test: (value) => /[A-Z]/.test(value) },
];

/**
 * @description Privacy tab (SCREEN_SPECS.md §S14): Current/New/Confirm password fields sharing
 * one show/hide toggle, a live rule checklist (✓ per rule as it's met, plus "Passwords match"),
 * and an "Update password" button that calls the real `POST /auth/change-password` through
 * `onUpdatePassword`.
 */
export function PrivacyTab({
  onUpdatePassword,
  hasPassword = true,
  onSetPassword,
}: PrivacyTabProps): React.JSX.Element {
  const [visible, setVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updating, setUpdating] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const allRulesMet = RULES.every((rule) => rule.test(newPassword)) && passwordsMatch;
  const needsCurrentPassword = hasPassword;
  const canSubmit = allRulesMet && (!needsCurrentPassword || currentPassword.length > 0);

  async function handleSubmit(): Promise<void> {
    if (!canSubmit || updating) return;
    setUpdating(true);
    setResult(null);
    try {
      if (needsCurrentPassword) await onUpdatePassword({ currentPassword, newPassword });
      else await onSetPassword?.(newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setResult({
        tone: 'success',
        message: needsCurrentPassword
          ? 'Password updated.'
          : 'Password set. You can now sign in with your email and password too.',
      });
    } catch (caught: unknown) {
      setResult({
        tone: 'error',
        message: caught instanceof Error ? caught.message : "Couldn't update your password.",
      });
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 rounded-[20px] border border-pb-border bg-pb-surface p-6">
      <div>
        <h2 className="text-[15px] font-bold text-pb-ink">
          {hasPassword ? 'Change password' : 'Set a password'}
        </h2>
        <p className="text-[12px] text-pb-muted">
          {hasPassword
            ? 'Use at least 8 characters with a number and an uppercase letter.'
            : 'You signed in with Google, so this account has no password yet. Set one to also sign in with your email. Use at least 8 characters with a number and an uppercase letter.'}
        </p>
      </div>

      <div className="border-t border-pb-border-strong" />

      <div className="flex flex-col gap-4">
        {hasPassword ? (
          <PbPasswordField
            label="Current password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            visible={visible}
            onVisibleChange={setVisible}
          />
        ) : null}
        <PbPasswordField
          label="New password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          visible={visible}
          onVisibleChange={setVisible}
        />
        <PbPasswordField
          label="Confirm new password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          visible={visible}
          onVisibleChange={setVisible}
        />
      </div>

      <ul className="flex flex-col gap-1.5">
        {[...RULES, { label: 'Passwords match', test: () => passwordsMatch }].map((rule) => {
          const met = rule.test(newPassword);
          return (
            <li
              key={rule.label}
              className={`flex items-center gap-1.5 text-[12px] ${met ? 'text-pb-green-700' : 'text-pb-muted'}`}
            >
              <span
                className={`flex size-4 shrink-0 items-center justify-center rounded-full ${met ? 'bg-pb-green-500 text-pb-surface' : 'bg-pb-surface-3'}`}
              >
                {met ? <CheckIcon className="size-2.5" /> : null}
              </span>
              {rule.label}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col items-start gap-2">
        <PbButton
          variant={canSubmit ? 'green' : 'primary'}
          busy={updating}
          disabled={!canSubmit}
          onClick={handleSubmit}
        >
          {updating ? 'Saving…' : hasPassword ? 'Update password' : 'Set password'}
        </PbButton>
        {result ? (
          <p
            className={`text-[12px] font-semibold ${result.tone === 'success' ? 'text-pb-green-700' : 'text-pb-red-600'}`}
          >
            {result.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
