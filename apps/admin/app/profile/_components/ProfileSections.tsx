'use client';

import type {
  AdminAccountDetails,
  AdminProfileAccount,
  UpdateAdminProfileRequest,
} from '@topsprep/types';
import {
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PB_CHIP,
  PB_CHIP_TONE,
  PB_INPUT,
  PB_LABEL,
  PB_SPINNER,
  PencilIcon,
} from '@topsprep/ui';
import { SettingsSection } from './SettingsSection';

const ROLE_LABEL: Record<AdminProfileAccount['role'], string> = {
  ADMIN: 'Administrator',
  ADMIN_REVIEWER: 'Admin reviewer',
  STUDENT: 'Student',
};

export interface PersonalInfoSectionProps {
  account: AdminProfileAccount;
  isEditing: boolean;
  isSaving: boolean;
  draft: UpdateAdminProfileRequest;
  onDraftChange: (patch: Partial<UpdateAdminProfileRequest>) => void;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
}

/**
 * @description "Personal info" (Pebble Profile tab): avatar, name, role/department chips, and the
 * First name / Last name / Email fields. Fields are locked until Edit; Cancel restores the saved
 * values and Save runs the profile mutation. Role is never editable here (server-verified role).
 * @param props - The saved account, the edit draft, and the edit/cancel/save handlers.
 */
export function PersonalInfoSection({
  account,
  isEditing,
  isSaving,
  draft,
  onDraftChange,
  onEdit,
  onCancel,
  onSave,
}: PersonalInfoSectionProps): React.JSX.Element {
  const fields: {
    id: keyof UpdateAdminProfileRequest;
    label: string;
    type: string;
    autoComplete: string;
  }[] = [
    { id: 'firstName', label: 'First name', type: 'text', autoComplete: 'given-name' },
    { id: 'lastName', label: 'Last name', type: 'text', autoComplete: 'family-name' },
    { id: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  ];

  return (
    <SettingsSection
      title="Personal info"
      description="How you appear in Pebble."
      actions={
        isEditing ? (
          <>
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.dangerOutline}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={isSaving}
              aria-busy={isSaving}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.green} font-bold`}
            >
              {isSaving ? <span aria-hidden="true" className={PB_SPINNER} /> : null}
              {isSaving ? 'Saving…' : 'Save'}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onEdit}
            className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.secondary} font-bold`}
          >
            <PencilIcon className="size-3.5" />
            Edit
          </button>
        )
      }
    >
      <div className="flex items-center gap-3.5">
        <span className="flex size-[60px] shrink-0 items-center justify-center rounded-full bg-pb-green-200 text-lg font-bold">
          {account.avatarInitials || '—'}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-[15px] font-bold">
            {account.fullName.trim() || 'Your name'}
          </span>
          <span className="flex flex-wrap gap-1.5">
            <span className={`${PB_CHIP} ${PB_CHIP_TONE.building}`}>
              {ROLE_LABEL[account.role]}
            </span>
            {account.department.trim() ? (
              <span className={`${PB_CHIP} ${PB_CHIP_TONE.neutral}`}>{account.department}</span>
            ) : null}
          </span>
        </div>
      </div>

      <div className="flex max-w-[420px] flex-col gap-5">
        {fields.map((field) => (
          <div key={field.id} className="flex flex-col gap-1.5">
            <label
              htmlFor={`profile-${field.id}`}
              className={`${PB_LABEL} font-medium text-pb-muted`}
            >
              {field.label}
            </label>
            <input
              id={`profile-${field.id}`}
              type={field.type}
              autoComplete={field.autoComplete}
              value={isEditing ? draft[field.id] : account[field.id]}
              placeholder="Not set"
              disabled={!isEditing}
              onChange={(event) => onDraftChange({ [field.id]: event.target.value })}
              className={`${PB_INPUT} h-11 px-[18px] disabled:border-pb-surface-3`}
            />
          </div>
        ))}
      </div>
    </SettingsSection>
  );
}

/**
 * @description "Account details": read-only metadata (type, member since, last login). Each value
 * falls back to an em dash when the backend hasn't reported it.
 * @param props - The account details from the profile overview.
 */
export function AccountDetailsSection({
  details,
}: {
  details: AdminAccountDetails;
}): React.JSX.Element {
  const rows = [
    { label: 'Account type', value: details.accountType },
    { label: 'Member since', value: details.memberSince },
    { label: 'Last login', value: details.lastLogin },
  ];
  return (
    <SettingsSection title="Account details" description="Set by Pebble. You can't change these.">
      <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-1 rounded-2xl border border-pb-border px-3.5 py-3"
          >
            <dt className="text-[11px] text-pb-muted">{row.label}</dt>
            <dd className="text-[13px] font-bold">{row.value.trim() || '—'}</dd>
          </div>
        ))}
      </dl>
    </SettingsSection>
  );
}
