export { PrismaClient, Prisma } from '../generated/prisma/client.js';
// Enums are also runtime objects in the generated client (e.g. Role.STUDENT), so they
// must be value exports, not `export type` — unlike the model interfaces below.
export {
  Role,
  QuestionType,
  ContextType,
  ReviewStatus,
  QuestionActivityKind,
  SessionMode,
  SessionStatus,
  NotificationKind,
  ReportProblemType,
  PracticalKind,
} from '../generated/prisma/client.js';
export type {
  User,
  UserSessionCounter,
  ExamDate,
  CompetencyLevel,
  School,
  Domain,
  Section,
  Subsection,
  Topic,
  Question,
  QuestionItem,
  MCQOption,
  ModelAnswer,
  ContextBlock,
  ContextBlockImage,
  QuestionDraft,
  QuestionActivity,
  PracticeSession,
  QuestionResponse,
  MasteryEstimate,
  MasterySnapshot,
  Notification,
  StudentNotificationPreference,
  ReportedProblem,
  SimulationExam,
  SimulationExamItem,
} from '../generated/prisma/client.js';
export { PrismaPg } from '@prisma/adapter-pg';
export { userSafeSelect } from './user-safe-select.js';
export { POOL_QUESTION_FILTER, PUBLISHED_QUESTION_FILTER } from './published-question-filter.js';
