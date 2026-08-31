import type { Role } from '../types/role.type';

// Mirrors userSafeSelect (packages/db) — password is never part of this shape.
export interface SafeUser {
  id: string;
  email: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}
