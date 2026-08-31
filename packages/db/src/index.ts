export { PrismaClient, Prisma } from '../generated/prisma/client.js';
// Enums are also runtime objects in the generated client (e.g. Role.STUDENT), so they
// must be value exports, not `export type` — unlike the model interfaces below.
export { Role, ItemType, ItemOrigin, ReviewStatus } from '../generated/prisma/client.js';
export type {
  User,
  CompetencyDomain,
  SyllabusTopic,
  PracticeItem,
  ItemDraft,
  ItemExplanation,
} from '../generated/prisma/client.js';
export { PrismaPg } from '@prisma/adapter-pg';
export { userSafeSelect } from './user-safe-select.js';
