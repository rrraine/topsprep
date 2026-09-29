import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg } from './index.js';

// See prisma.config.ts — the monorepo root .env is the single source of truth. Note the extra
// '../' versus prisma.config.ts: this file lives one directory deeper, under src/.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

// PROVISIONAL — the authoritative TOPCIT syllabus/topic list isn't in the repo yet
// (docs/TO-RESOLVE.md #20). These are the same 7 placeholder names the Admin frontend has always
// hardcoded (CONTENT_BANK_TOPICS / CONTENT_BANK_FILTER_GROUPS), now backed by real rows so
// `ContentBankService.createItem`'s topic lookup actually resolves — seeded only to unblock real
// question authoring today. `referenceUrl` is an obvious, deliberately-fake placeholder (design
// rule #4 forbids reproducing syllabus excerpts, and there's no real official URL to link yet) —
// replace every one of these with the real TOPCIT topic codes/names/reference URLs once available,
// via `prisma migrate` + a data migration, not a silent edit here.
const PLACEHOLDER_REFERENCE_URL = 'https://example.com/topcit-syllabus-placeholder';
const SYLLABUS_TOPICS = [
  { code: 'SW_DEVELOPMENT', name: 'SW Development', domainCode: 'TECHNOLOGY', displayOrder: 1 },
  {
    code: 'DATA_STRUCTURES_ALGO',
    name: 'Data Structures & Algo',
    domainCode: 'TECHNOLOGY',
    displayOrder: 2,
  },
  { code: 'DATABASE_DESIGN', name: 'Database Design', domainCode: 'TECHNOLOGY', displayOrder: 3 },
  {
    code: 'NETWORK_SECURITY',
    name: 'Network & Security',
    domainCode: 'TECHNOLOGY',
    displayOrder: 4,
  },
  {
    code: 'SOFTWARE_ENGINEERING',
    name: 'Software Engineering',
    domainCode: 'TECHNOLOGY',
    displayOrder: 5,
  },
  {
    code: 'AI_MACHINE_LEARNING',
    name: 'AI & Machine Learning',
    domainCode: 'TECHNOLOGY',
    displayOrder: 6,
  },
  {
    code: 'MATH_FOR_COMPUTING',
    name: 'Math for Computing',
    domainCode: 'BUSINESS_STRATEGY',
    displayOrder: 1,
  },
] as const;

/**
 * Seeds the two competency domains (DATA-MODEL.md Part 4), the singleton
 * `DescriptionGradingConfig` row, and (provisionally — see `SYLLABUS_TOPICS`) syllabus topics.
 * Idempotent via upsert so re-running is safe.
 */
async function main(): Promise<void> {
  await prisma.competencyDomain.upsert({
    where: { code: 'TECHNOLOGY' },
    update: {},
    create: { code: 'TECHNOLOGY', name: 'Technology', displayOrder: 1 },
  });

  await prisma.competencyDomain.upsert({
    where: { code: 'BUSINESS_STRATEGY' },
    update: {},
    create: { code: 'BUSINESS_STRATEGY', name: 'Business/Strategy', displayOrder: 2 },
  });

  for (const topic of SYLLABUS_TOPICS) {
    await prisma.syllabusTopic.upsert({
      where: { code: topic.code },
      update: {},
      create: {
        code: topic.code,
        name: topic.name,
        referenceUrl: PLACEHOLDER_REFERENCE_URL,
        displayOrder: topic.displayOrder,
        domain: { connect: { code: topic.domainCode } },
      },
    });
  }

  // The static rubric an admin picks a leniency level from when authoring a DESCRIPTION item —
  // not admin-editable per question (see schema.prisma's DescriptionGradingConfig doc comment).
  await prisma.descriptionGradingConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      bands: {
        lenient: [
          { level: 5, min: 90, max: 100 },
          { level: 4, min: 75, max: 89 },
          { level: 3, min: 50, max: 74 },
          { level: 2, min: 25, max: 49 },
          { level: 1, min: 0, max: 24 },
        ],
        standard: [
          { level: 5, min: 100, max: 100 },
          { level: 4, min: 85, max: 89 },
          { level: 3, min: 65, max: 84 },
          { level: 2, min: 50, max: 74 },
          { level: 1, min: 0, max: 49 },
        ],
        strict: [
          { level: 5, min: 100, max: 100 },
          { level: 4, min: 90, max: 99 },
          { level: 3, min: 75, max: 89 },
          { level: 2, min: 50, max: 74 },
          { level: 1, min: 0, max: 49 },
        ],
      },
    },
  });
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
