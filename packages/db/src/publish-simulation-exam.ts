import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient, PrismaPg } from './index.js';
import {
  connectionHost,
  isLocalHost,
  parsePublishArgs,
  planPublish,
  publishQuestions,
  type PublishCandidate,
} from './publish-simulation-exam.util.js';

// See seed.ts — the monorepo root .env is the single source of truth.
const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env'), quiet: true });

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// Prisma's default interactive-transaction timeout is 5 s, too short for publishing a whole paper
// over the internet to Neon (it surfaces as a misleading error).
const PUBLISH_TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 120_000 };

/**
 * Publishes ONE named simulation exam paper: for each slot, what an admin approval does in
 * `ReviewQueueService.approve` (delete the `QuestionDraft`, create the `QuestionItem`), all in one
 * transaction. This is the ONLY code that publishes the simulation set (design rule 3: no other
 * auto-publish path); it exists because the developer approved the answer key in chat, recorded
 * through the required `--approved-by`. No `QuestionActivity` row is written (it needs a real
 * user as actor and `--approved-by` is free text), so the approval is on record in this log line
 * and in CLOSED_DECISIONS.md.
 *
 * Usage: `publish-simulation-exam.ts --exam "<name>" --approved-by "<who>" [--dry-run] [--yes]`.
 * Refuses (nothing written) unless every item is a clean DRAFT with its options/model-answer row;
 * an already fully published paper is a no-op. Logs counts only, never question text. A
 * non-localhost database host needs `--yes`.
 */
async function main(): Promise<void> {
  const args = parsePublishArgs(process.argv.slice(2));
  const host = connectionHost(connectionString);
  console.warn(`Target database host: ${host}`);

  const exams = await prisma.simulationExam.findMany({
    where: { name: args.exam },
    select: { id: true },
  });
  if (exams.length !== 1) {
    console.error(
      exams.length === 0
        ? 'No simulation exam has that name. Nothing was written.'
        : 'More than one simulation exam has that name. Nothing was written.',
    );
    process.exitCode = 1;
    return;
  }
  const examId = exams[0]!.id;

  const rows = await prisma.simulationExamItem.findMany({
    where: { examId },
    select: {
      questionId: true,
      question: {
        select: {
          type: true,
          questionItem: { select: { id: true } },
          questionDraft: { select: { id: true } },
          mcqOption: { select: { id: true } },
          modelAnswer: { select: { id: true } },
        },
      },
    },
  });
  const candidates: PublishCandidate[] = rows.map(({ question }) => ({
    type: question.type,
    hasDraft: question.questionDraft !== null,
    hasItem: question.questionItem !== null,
    hasMcqOption: question.mcqOption !== null,
    hasModelAnswer: question.modelAnswer !== null,
  }));

  const plan = planPublish(candidates);
  if (plan.action === 'refuse') {
    for (const problem of plan.problems) console.error(problem);
    console.error('Refusing to publish. Nothing was written.');
    process.exitCode = 1;
    return;
  }
  if (plan.action === 'noop') {
    console.warn(`All ${plan.count} item(s) are already published. Nothing to do.`);
    return;
  }
  if (args.dryRun) {
    console.warn(`Dry run: would publish ${plan.count} item(s) (approved by ${args.approvedBy}).`);
    return;
  }
  if (!isLocalHost(host) && !args.yes) {
    console.error(`The target host is not localhost (${host}). Re-run with --yes to confirm.`);
    process.exitCode = 1;
    return;
  }

  const ids = rows.map((row) => row.questionId);
  await prisma.$transaction(async (tx) => {
    await publishQuestions(tx, ids);
  }, PUBLISH_TRANSACTION_OPTIONS);
  console.warn(
    `Published ${plan.count} item(s) of the simulation exam. Approved by: ${args.approvedBy}. At: ${new Date().toISOString()}.`,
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
