import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg, QuestionType } from './index.js';
import { findPracticalCandidates } from './practical-questions.util.js';

// See seed.ts — the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

/**
 * Read-only: prints every untagged CRITICAL_THINKING question that looks like a diagram/code task,
 * so an admin can tag it as practical. Writes nothing.
 */
async function main(): Promise<void> {
  const rows = await prisma.question.findMany({
    where: { type: QuestionType.CRITICAL_THINKING, practicalKind: null },
    select: { id: true, questionText: true, topic: { select: { name: true } } },
  });
  const matched = new Set(
    findPracticalCandidates(rows.map((row) => ({ id: row.id, text: row.questionText }))),
  );
  const candidates = rows.filter((row) => matched.has(row.id));
  for (const row of candidates) {
    console.warn(
      `${row.id}\t${row.topic.name}\t${row.questionText.slice(0, 80).replace(/\s+/g, ' ')}`,
    );
  }
  console.warn(`${candidates.length} candidate(s).`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
