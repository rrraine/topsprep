export interface PasswordRequirement {
  id: string;
  label: string;
  test: (password: string) => boolean;
}

/** Minimum password requirements checked live by the Sign Up form and the Security tab's inline
 * validation. Mirrors the backend's PASSWORD_MIN_LENGTH/PASSWORD_COMPLEXITY_PATTERN
 * (apps/api/src/auth/constants/auth.constant.ts) — keep the two in sync. */
export const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
  { id: 'length', label: 'At least 8 characters', test: (password) => password.length >= 8 },
  { id: 'uppercase', label: 'One uppercase letter', test: (password) => /[A-Z]/.test(password) },
  { id: 'lowercase', label: 'One lowercase letter', test: (password) => /[a-z]/.test(password) },
  { id: 'number', label: 'One number', test: (password) => /[0-9]/.test(password) },
];

/** Upper bound from the backend's PASSWORD_MAX_LENGTH (bcrypt ignores bytes past 72). Not part of
 * the live checklist above — almost nobody hits it — so forms check it on submit instead. */
export const PASSWORD_MAX_LENGTH = 72;

/** True once `password` satisfies every entry in `PASSWORD_REQUIREMENTS`. */
export function meetsPasswordRequirements(password: string): boolean {
  return PASSWORD_REQUIREMENTS.every((requirement) => requirement.test(password));
}
