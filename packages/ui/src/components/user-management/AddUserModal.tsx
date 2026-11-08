'use client';

import type { CreateUserInput, NewUserRole } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { FieldInput } from '../FieldInput';
import { FieldSelect } from '../FieldSelect';
import { EyeIcon } from '../icons/EyeIcon';
import { EyeOffIcon } from '../icons/EyeOffIcon';
import { UserPlusIcon } from '../icons/UserPlusIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';

const TABS: { value: NewUserRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'admin', label: 'Administrator' },
  { value: 'admin-reviewer', label: 'Admin reviewer' },
];

const SUBMIT_LABELS: Record<NewUserRole, string> = {
  student: 'Create Student',
  admin: 'Create Admin',
  'admin-reviewer': 'Create Admin reviewer',
};

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  studentId: string;
  yearLevel: string;
  program: string;
}

const EMPTY_FORM: FormState = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  studentId: '',
  yearLevel: '',
  program: '',
};

export interface AddUserModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreateUserInput) => Promise<void>;
  programs: string[];
  yearLevels: string[];
}

/**
 * @description The Add User modal: a Student/Administrator/Admin reviewer tab pill (sliding white indicator,
 * animated text color) over a shared "Account Details" section, with a Student-only "Academic
 * Info" section that smoothly expands/collapses (grid-template-rows + opacity, not a hard show/
 * hide) when the tab changes, so the layout never just snaps. Submission itself (success/failure)
 * is the caller's responsibility — this component only collects and validates the form.
 * @param props - Open state, close/submit handlers, and the Program/Year Level dropdown options.
 */
export function AddUserModal({
  open,
  onClose,
  onSubmit,
  programs,
  yearLevels,
}: AddUserModalProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<NewUserRole>('student');
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab('student');
      setForm(EMPTY_FORM);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setSubmitting(false);
      setFormError(null);
    }
  }, [open]);

  const isStudent = activeTab === 'student';
  const activeTabIndex = TABS.findIndex((tab) => tab.value === activeTab);

  function updateForm<Key extends keyof FormState>(key: Key, value: FormState[Key]): void {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFormError(null);
  }

  function validate(): string | null {
    if (!form.firstName.trim()) return 'First name is required.';
    if (!form.lastName.trim()) return 'Last name is required.';
    if (!form.email.trim()) return 'Email address is required.';
    // Same rule the backend enforces (RegisterDto/CreateUserDto) — caught here so the admin
    // doesn't wait on a round trip to learn the password is too weak.
    if (form.password.length < 8 || !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password)) {
      return 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.';
    }
    if (form.password !== form.confirmPassword) return 'Passwords do not match.';
    if (isStudent && !form.program) return 'Program is required.';
    return null;
  }

  async function handleSubmit(): Promise<void> {
    const validationError = validate();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        role: activeTab,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(isStudent
          ? {
              studentId: form.studentId.trim() || undefined,
              yearLevel: form.yearLevel || undefined,
              program: form.program,
            }
          : {}),
      });
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      panelClassName="flex max-h-[85vh] w-full max-w-[512px] flex-col overflow-hidden rounded-[24px] border border-pb-border bg-pb-surface shadow-pb-modal"
      backdropClassName="bg-[rgba(var(--pb-shade),0.32)]"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-pb-divider px-6 py-5">
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-pb-green-50 text-pb-green-700">
            <UserPlusIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-[17px] font-bold text-pb-ink">Create new user</h2>
            <p className="text-[11px] text-pb-muted">
              Fill in the details to register a new student, admin or admin reviewer.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="pb-hit flex size-8 shrink-0 items-center justify-center rounded-full text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <div className="relative flex rounded-full bg-pb-surface-3 p-1">
          <div
            className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-full border border-pb-border bg-pb-surface transition-transform duration-200 ease-out"
            style={{ transform: `translateX(${activeTabIndex * 100}%)` }}
          />
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={`relative z-10 flex-1 rounded-full py-2.5 text-xs font-semibold transition-colors duration-200 ${
                activeTab === tab.value ? 'text-pb-ink' : 'text-pb-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div>
          <p className="text-xs font-bold text-pb-ink">Account Details</p>
          <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2">
            <FieldInput
              label="First Name"
              required
              value={form.firstName}
              onChange={(value) => updateForm('firstName', value)}
              placeholder="e.g. Maria"
            />
            <FieldInput
              label="Last Name"
              required
              value={form.lastName}
              onChange={(value) => updateForm('lastName', value)}
              placeholder="e.g. Dela Cruz"
            />
            <div className="sm:col-span-2">
              <FieldInput
                label="Email Address"
                required
                type="email"
                value={form.email}
                onChange={(value) => updateForm('email', value)}
                placeholder="you@university.edu.ph"
              />
            </div>
            <FieldInput
              label="Password"
              required
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(value) => updateForm('password', value)}
              placeholder="8+ chars, A–Z, a–z, 0–9"
              endAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-pb-muted hover:text-pb-muted"
                >
                  {showPassword ? (
                    <EyeOffIcon className="size-3.5" />
                  ) : (
                    <EyeIcon className="size-3.5" />
                  )}
                </button>
              }
            />
            <FieldInput
              label="Confirm Password"
              required
              type={showConfirmPassword ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={(value) => updateForm('confirmPassword', value)}
              placeholder="Repeat password"
              endAdornment={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  className="text-pb-muted hover:text-pb-muted"
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon className="size-3.5" />
                  ) : (
                    <EyeIcon className="size-3.5" />
                  )}
                </button>
              }
            />
          </div>
        </div>

        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
            isStudent ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          }`}
        >
          <div
            className={`overflow-hidden transition-opacity duration-200 ${
              isStudent ? 'opacity-100 delay-100' : 'opacity-0'
            }`}
          >
            <p className="text-xs font-bold text-pb-ink">Academic Info</p>
            <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2">
              <FieldInput
                label="Student ID"
                value={form.studentId}
                onChange={(value) => updateForm('studentId', value)}
                placeholder="e.g. 2021-00123 (optional)"
              />
              <FieldSelect
                label="Year Level"
                value={form.yearLevel}
                onChange={(value) => updateForm('yearLevel', value)}
                options={[
                  { value: '', label: 'Select year (optional)' },
                  ...yearLevels.map((year) => ({ value: year, label: year })),
                ]}
              />
              <FieldSelect
                label="Program"
                required
                value={form.program}
                onChange={(value) => updateForm('program', value)}
                options={[
                  { value: '', label: 'Select program' },
                  ...programs.map((program) => ({ value: program, label: program })),
                ]}
              />
            </div>
          </div>
        </div>

        {formError ? <p className="text-xs text-pb-red-600">{formError}</p> : null}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-pb-divider px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="pb-hit flex-1 rounded-full border-[1.5px] border-pb-ink py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-pb-ink py-2.5 text-sm font-semibold text-pb-surface transition-[background-color] duration-200 hover:bg-pb-ink-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <UserPlusIcon className="size-3.5" />
          {submitting ? 'Creating…' : SUBMIT_LABELS[activeTab]}
        </button>
      </div>
    </Modal>
  );
}
