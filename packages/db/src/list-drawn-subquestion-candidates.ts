import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg, QuestionType } from './index.js';
import { findDrawnSubQuestionCandidates } from './practical-questions.util.js';

// See seed.ts: the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

/**
 * Read-only: prints every multi-part Descriptive / Critical Thinking question that has a
 * sub-question asking the student to draw a diagram but is still a written part (`///(n)`), so it
 * shows a textbox instead of draw.io. For each one it shows the question id, topic, which part,
 * the diagram kind the wording points to, and the part's text, so an admin can open the question
 * and change `///(n)` to `///(n:KIND)` and add a model diagram. Writes nothing.
 */
async function main(): Promise<void> {
  const rows = await prisma.question.findMany({
    where: {
      type: { in: [QuestionType.DESCRIPTIVE, QuestionType.CRITICAL_THINKING] },
      practicalKind: null,
      questionText: { contains: '///SUBQUESTIONS' },
    },
    select: { id: true, questionText: true, topic: { select: { name: true } } },
  });
  const topicById = new Map(rows.map((row) => [row.id, row.topic.name]));
  const candidates = findDrawnSubQuestionCandidates(
    rows.map((row) => ({ id: row.id, text: row.questionText })),
  );

  for (const candidate of candidates) {
    console.warn(
      [
        candidate.id,
        topicById.get(candidate.id) ?? '',
        `part ${candidate.part}`,
        candidate.mixed
          ? 'SPLIT: draws and also asks for words'
          : `///(${candidate.part}:${candidate.kind})`,
        candidate.statement.slice(0, 100),
      ].join('\t'),
    );
  }
  const questionCount = new Set(candidates.map((candidate) => candidate.id)).size;
  console.warn(
    `${candidates.length} drawn sub-question(s) in ${questionCount} question(s), out of ${rows.length} multi-part question(s) checked.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
