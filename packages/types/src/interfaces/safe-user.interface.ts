import type { Role } from '../types/role.type.js';

// Mirrors userSafeSelect (packages/db) — passwordHash is never part of this shape.
export interface SafeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  targetExamDate: Date | null;
  goalCompetencyLevel: number | null;
  createdAt: Date;
  updatedAt: Date;
}
