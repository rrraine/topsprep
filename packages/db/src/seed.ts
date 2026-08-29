import 'dotenv/config';
import { PrismaClient, PrismaPg } from './index.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

/**
 * Seeds the two competency domains only (DATA-MODEL.md Part 4). Idempotent via
 * upsert on `code` so re-running is safe. Syllabus topics are intentionally not
 * seeded here — the authoritative TOPCIT topic list isn't in the repo yet.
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
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
