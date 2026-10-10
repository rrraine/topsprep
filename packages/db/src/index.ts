export { PrismaClient, Prisma } from '../generated/prisma/client.js';
// Enums are also runtime objects in the generated client (e.g. Role.STUDENT), so they
// must be value exports, not `export type` — unlike the model interfaces below.
export {
  Role,
  ItemType,
  ItemOrigin,
  ReviewStatus,
  SessionMode,
  SessionStatus,
  NotificationKind,
} from '../generated/prisma/client.js';
export type {
  User,
  CompetencyDomain,
  Area,
  Section,
  Subsection,
  Topic,
  Subtopic,
  PracticeItem,
  ItemDraft,
  ItemExplanation,
  PracticeSession,
  ItemResponse,
  MasteryEstimate,
  MasterySnapshot,
  Notification,
} from '../generated/prisma/client.js';
export { PrismaPg } from '@prisma/adapter-pg';
export { userSafeSelect } from './user-safe-select.js';
