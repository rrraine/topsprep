import type { Role } from '../types/role.type.js';

// Mirrors userSafeSelect (packages/db) — password is never part of this shape.
export interface SafeUser {
  id: string;
  email: string;
  /** Null until set — captured at sign-up (optional) or via the Profile page. */
  firstName: string | null;
  lastName: string | null;
  role: Role;
  targetExamDate: Date | null;
  goalLevel: number | null;
  createdAt: Date;
  updatedAt: Date;
}
