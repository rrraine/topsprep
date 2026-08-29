export { PrismaClient, Prisma } from '../generated/prisma/client.js';
export type { Role, User, CompetencyDomain, SyllabusTopic } from '../generated/prisma/client.js';
export { PrismaPg } from '@prisma/adapter-pg';
export { userSafeSelect } from './user-safe-select.js';
