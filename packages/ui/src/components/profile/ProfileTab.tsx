'use client';

import {
  PH_REGIONS,
  SCHOOL_NAME_MAX_LENGTH,
  phRegionLabel,
  type SchoolSuggestion,
} from '@topsprep/types';
import { useEffect, useState } from 'react';
import { GoogleIcon } from '../icons/GoogleIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { PbButton } from '../pebble/PbButton';
import { PbDialog } from '../pebble/PbDialog';
import { PbInput } from '../pebble/PbInput';
import { PbSchoolSuggestInput } from '../pebble/PbSchoolSuggestInput';
import { PbSelect } from '../pebble/PbSelect';

const REGION_OPTIONS = [
  { value: '', label: 'Select your region' },
  ...PH_REGIONS.map((region) => ({ value: region.code, label: region.label })),
];

export interface ProfileTabPersonalInfo {
  firstName: string;
  lastName: string;
  email: string;
  /** Blank until set. */
  school: string;
  /** Set only when `school` is an unmodified pick from `onSchoolQuery`'s suggestions — `null` for
   *  free-typed/fallback text (the host resolves that case server-side). */
  schoolId: string | null;
  /** A `PH_REGIONS` code, or blank until set. */
  region: string;
}

export type ProfileTabEditableInfo = Omit<ProfileTabPersonalInfo, 'email'>;

export interface ProfileTabProps {
  initials: string;
  fullName: string | null;
  memberSinceLabel: string | null;
  personalInfo: ProfileTabPersonalInfo;
  /** Saves name, school and region (email is read-only, Standards §S14). Resolving ends the
   * "Saving…" state and flashes "Saved"; rejecting keeps the form open with `errorMessage`. */
  onSave: (values: ProfileTabEditableInfo) => Promise<void>;
  /** `GET /student/schools/suggest` (or equivalent), debounced internally by the input. */
  onSchoolQuery: (query: string) => Promise<SchoolSuggestion[]>;
  errorMessage?: string | null;
  onSignOutAllDevices: () => void;
  isSigningOutAllDevices?: boolean;
  signOutAllDevicesResult?: string | null;
  /** Rejecting (e.g. an incorrect password) keeps the dialog open with the thrown error's
   *  `message`; resolving navigates the student away, so this component never needs to reset its
   *  own state on success. Blank for a Google-only account — the backend skips the check then. */
  onDeleteAccount: (currentPassword: string) => Promise<void>;
}

/** How long the "Saved" flash stays up after a successful save. */
const SAVED_FLASH_MS = 2500;

/** Read-only field look (prototype `piBg`/`piBorder` while locked): a grey fill with a matching
 *  border, so a locked field reads as a value rather than an input waiting for text. */
const LOCKED_FIELD_CLASS = 'border-pb-surface-3! bg-pb-surface-3!';

/**
 * @description Profile tab (SCREEN_SPECS.md §S14): a locked→Edit→Cancel/Save "Personal info"
 * card (avatar, name, "Member since …", First/Last name fields, read-only Email, a "Change
 * photo" button that only appears while editing) and a "Security" card (Google account/This
 * device rows — both mocked, there's no backend field for either — "Sign out of all devices",
 * and a danger "Delete account" button that opens a confirmation dialog).
 */
export function ProfileTab({
  initials,
  fullName,
  memberSinceLabel,
  personalInfo,
  onSave,
  onSchoolQuery,
  errorMessage,
  onSignOutAllDevices,
  isSigningOutAllDevices = false,
  signOutAllDevicesResult,
  onDeleteAccount,
}: ProfileTabProps): React.JSX.Element {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState(personalInfo);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(personalInfo);
  }, [personalInfo, editing]);

  useEffect(() => {
    if (!saved) return;
    const timeout = setTimeout(() => setSaved(false), SAVED_FLASH_MS);
    return () => clearTimeout(timeout);
  }, [saved]);

  async function handleSave(): Promise<void> {
    setSaving(true);
    try {
      await onSave({
        firstName: draft.firstName,
        lastName: draft.lastName,
        school: draft.school,
        schoolId: draft.schoolId,
        region: draft.region,
      });
      setEditing(false);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  function closeDeleteDialog(): void {
    setDeleteDialogOpen(false);
    setDeletePassword('');
    setDeleteError(null);
  }

  async function handleDeleteAccount(): Promise<void> {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteAccount(deletePassword);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Couldn't delete your account");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-5 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-pb-ink">Personal info</h2>
            <p className="text-[12px] text-pb-muted">How you appear in Pebble.</p>
          </div>
          {editing ? (
            <div className="flex items-center gap-2">
              {saved ? (
                <span className="text-[12px] font-semibold text-pb-green-700">Saved</span>
              ) : null}
              <PbButton
                variant="danger"
                size="sm"
                onClick={() => {
                  setDraft(personalInfo);
                  setEditing(false);
                }}
              >
                Cancel
              </PbButton>
              <PbButton variant="green" size="sm" busy={saving} onClick={handleSave}>
                {saving ? 'Saving…' : 'Save'}
              </PbButton>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {saved ? (
                <span className="text-[12px] font-semibold text-pb-green-700">Saved</span>
              ) : null}
              <PbButton
                variant="primary"
                size="sm"
                iconLeft={<PencilIcon className="size-3.5" />}
                onClick={() => setEditing(true)}
              >
                Edit
              </PbButton>
            </div>
          )}
        </div>

        <div className="border-t border-pb-border-strong" />

        <div className="flex items-center gap-3.5">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-pb-avatar text-[18px] font-bold text-pb-nav-active-ink">
            {initials}
          </span>
          <div>
            <p className="text-[15px] font-bold text-pb-ink">{fullName ?? 'Add your name'}</p>
            <p className="text-[12px] text-pb-muted">Member since {memberSinceLabel ?? '—'}</p>
            {editing ? (
              <button
                type="button"
                disabled
                title="Photo updates aren't supported yet"
                className="mt-1.5 text-[12px] font-semibold text-pb-ink underline decoration-pb-border-strong underline-offset-2 disabled:cursor-not-allowed disabled:text-pb-faint"
              >
                Change photo
              </button>
            ) : null}
          </div>
        </div>

        {errorMessage ? <p className="text-[12px] text-pb-red-600">{errorMessage}</p> : null}

        <div className="grid grid-cols-1 gap-4">
          <PbInput
            label="First name"
            value={editing ? draft.firstName : personalInfo.firstName}
            disabled={!editing}
            locked={!editing}
            className={editing ? '' : LOCKED_FIELD_CLASS}
            onChange={(event) => setDraft((prev) => ({ ...prev, firstName: event.target.value }))}
          />
          <PbInput
            label="Last name"
            value={editing ? draft.lastName : personalInfo.lastName}
            disabled={!editing}
            locked={!editing}
            className={editing ? '' : LOCKED_FIELD_CLASS}
            onChange={(event) => setDraft((prev) => ({ ...prev, lastName: event.target.value }))}
          />
        </div>
        <PbInput
          label="Email"
          value={personalInfo.email}
          disabled
          locked
          className={`${LOCKED_FIELD_CLASS} text-pb-muted!`}
          title="Email can't be changed here"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {editing ? (
            <PbSchoolSuggestInput
              label="School"
              placeholder="e.g. Cebu Institute of Technology – University"
              maxLength={SCHOOL_NAME_MAX_LENGTH}
              value={draft.school}
              onChange={(value) => setDraft((prev) => ({ ...prev, school: value, schoolId: null }))}
              onSelect={(option) =>
                setDraft((prev) => ({ ...prev, school: option.name, schoolId: option.id }))
              }
              onQuery={onSchoolQuery}
            />
          ) : (
            <PbInput
              label="School"
              placeholder="Not set"
              value={personalInfo.school}
              disabled
              locked
              className={LOCKED_FIELD_CLASS}
            />
          )}
          {editing ? (
            <div>
              <span className="mb-1.5 block pl-3.5 text-[12px] font-semibold text-pb-ink">
                Region
              </span>
              <PbSelect
                aria-label="Region"
                value={draft.region}
                onChange={(value) => setDraft((prev) => ({ ...prev, region: value }))}
                options={REGION_OPTIONS}
                className="w-full"
              />
            </div>
          ) : (
            <PbInput
              label="Region"
              value={phRegionLabel(personalInfo.region) ?? ''}
              placeholder="Not set"
              disabled
              locked
              className={LOCKED_FIELD_CLASS}
            />
          )}
        </div>
        <p className="-mt-2 pl-3.5 text-[11px] text-pb-muted">
          School and region are only used to compare your Mock Exam score with students there on the
          Dashboard&apos;s Benchmark tab. No one else sees them.
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface p-6">
        <div>
          <h2 className="text-[15px] font-bold text-pb-ink">Security</h2>
          <p className="text-[12px] text-pb-muted">Sign-in and sessions.</p>
        </div>

        <div className="border-t border-pb-border-strong" />

        <div className="flex items-center gap-3 rounded-2xl border border-pb-border px-3.5 py-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-pb-border-strong bg-pb-surface">
            <GoogleIcon className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-pb-ink">Google account</p>
            <p className="truncate text-[11px] text-pb-muted">{personalInfo.email}</p>
          </div>
          <span className="shrink-0 rounded-full bg-pb-green-50 px-2.5 py-1 text-[11px] font-bold text-pb-green-700">
            Connected
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-pb-border px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-pb-ink">This device</p>
            <p className="text-[11px] text-pb-muted">Chrome on Windows · Manila · active now</p>
          </div>
          <PbButton
            variant="secondary"
            size="sm"
            busy={isSigningOutAllDevices}
            onClick={onSignOutAllDevices}
            className="border-pb-red-600! text-pb-red-600! hover:bg-pb-red-50!"
          >
            Sign out of all devices
          </PbButton>
        </div>
        {signOutAllDevicesResult ? (
          <p className="-mt-2 pl-1 text-[12px] text-pb-muted">{signOutAllDevicesResult}</p>
        ) : null}

        <div>
          <PbButton variant="danger-ghost" onClick={() => setDeleteDialogOpen(true)}>
            Delete account
          </PbButton>
        </div>
      </div>

      <PbDialog
        open={deleteDialogOpen}
        onClose={closeDeleteDialog}
        title="Delete your account?"
        description="This permanently removes access to your account — your study history stays on record. This can't be undone."
        footer={
          <>
            <PbButton variant="green" onClick={closeDeleteDialog}>
              Keep my account
            </PbButton>
            <PbButton variant="danger" busy={deleting} onClick={() => void handleDeleteAccount()}>
              {deleting ? 'Deleting…' : 'Delete account'}
            </PbButton>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <PbInput
            type="password"
            label="Current password"
            value={deletePassword}
            onChange={(event) => setDeletePassword(event.target.value)}
            error={deleteError ?? undefined}
          />
          <p className="text-[12px] text-pb-muted">Leave blank if you signed in with Google.</p>
        </div>
      </PbDialog>
    </div>
  );
}
