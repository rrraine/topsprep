import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { isDiagramKind } from '@topsprep/types';
import { PrismaClient, PrismaPg, QuestionType, ReviewStatus } from './index.js';
import { parsePracticalQuestionFile } from './practical-questions.util.js';

// See seed.ts — the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

/**
 * Bulk-creates Practical Playground questions from a JSON file (usage:
 * `import-practical-questions.ts <file.json>`). Writes the same rows the admin's createItem
 * does, but ALWAYS as a `DRAFT` with a `QuestionDraft` marker — never a `QuestionItem`, so
 * nothing is published without going through the review queue.
 */
async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: import-practical-questions.ts <file.json>');

  const entries = parsePracticalQuestionFile(JSON.parse(readFileSync(resolve(file), 'utf8')));

  // Resolve every topic up front so a bad topicId aborts before anything is written.
  const domainByTopic = new Map<string, number>();
  for (const [index, entry] of entries.entries()) {
    if (domainByTopic.has(entry.topicId)) continue;
    const topic = await prisma.topic.findUnique({
      where: { id: entry.topicId },
      include: { subsection: { select: { section: { select: { domainId: true } } } } },
    });
    if (!topic) throw new Error(`entry ${index + 1}: no topic with id ${entry.topicId}`);
    domainByTopic.set(entry.topicId, topic.subsection.section.domainId);
  }

  for (const entry of entries) {
    const created = await prisma.question.create({
      data: {
        domainId: domainByTopic.get(entry.topicId)!,
        topicId: entry.topicId,
        type: QuestionType.CRITICAL_THINKING,
        questionText: entry.question,
        aiExplanationText: '',
        criticalThinkingScore: entry.criticalThinkingScore,
        practicalKind: entry.practicalKind,
        modelAnswer: {
          create: isDiagramKind(entry.practicalKind)
            ? { modelText: [], modelDiagramXml: entry.modelDiagramXml! }
            : { modelText: [entry.modelCode!] },
        },
        ...(entry.context
          ? {
              contextBlock: {
                create: { contextType: 'TEXTCODE' as const, contextTextcode: entry.context },
              },
            }
          : {}),
        questionDraft: { create: { status: ReviewStatus.DRAFT } },
      },
      select: { id: true },
    });
    console.warn(`Created draft ${created.id} (${entry.practicalKind})`);
  }
  console.warn(`Imported ${entries.length} draft question(s). Review them in the review queue.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
