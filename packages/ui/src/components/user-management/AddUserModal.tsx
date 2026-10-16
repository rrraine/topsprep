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
];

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
 * @description The Add User modal: a Student/Administrator tab pill (sliding white indicator,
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
      panelClassName="flex max-h-[85vh] w-full max-w-[512px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#f3f4f6] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#fef9eb] text-[#f5b731]">
            <UserPlusIcon className="size-4" />
          </span>
          <div>
            <p className="font-heading text-sm font-bold text-[#101828]">Create New User</p>
            <p className="text-[11px] text-[#99a1af]">
              Fill in the details to register a new student or admin.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
        <div className="relative flex rounded-xl bg-[#f3f4f6] p-1">
          <div
            className="absolute inset-y-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-sm transition-transform duration-200 ease-out"
            style={{ transform: isStudent ? 'translateX(0)' : 'translateX(calc(100% + 8px))' }}
          />
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={`relative z-10 flex-1 rounded-lg py-2 text-xs font-semibold transition-colors duration-200 ${
                activeTab === tab.value ? 'text-[#101828]' : 'text-[#6a7282]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div>
          <p className="text-[10px] font-bold tracking-[1px] text-[#99a1af] uppercase">
            Account Details
          </p>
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
                  className="text-[#99a1af] hover:text-[#6a7282]"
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
                  className="text-[#99a1af] hover:text-[#6a7282]"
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
            <p className="text-[10px] font-bold tracking-[1px] text-[#99a1af] uppercase">
              Academic Info
            </p>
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

        {formError ? <p className="text-xs text-[#ef4444]">{formError}</p> : null}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-[#f3f4f6] px-5 py-4">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-xl border border-[#e5e7eb] py-2.5 text-sm font-medium text-[#4a5565] hover:bg-[#f9fafb]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#f5b731] py-2.5 text-sm font-semibold text-[#101828] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <UserPlusIcon className="size-3.5" />
          {submitting ? 'Creating…' : isStudent ? 'Create Student' : 'Create Admin'}
        </button>
      </div>
    </Modal>
  );
}
