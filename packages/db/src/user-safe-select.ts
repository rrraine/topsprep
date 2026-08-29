import type { Prisma } from '../generated/prisma/client.js';

/**
 * Excludes `password` from every Prisma query touching `User` — apply this
 * explicitly rather than relying on a global default (per docs/CONVENTIONS.md §3).
 */
export const userSafeSelect = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;
