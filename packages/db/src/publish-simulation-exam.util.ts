/** What the publish step needs to know about one paper slot's question. */
export interface PublishCandidate {
  type: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER' | 'DESCRIPTIVE' | 'CRITICAL_THINKING';
  hasDraft: boolean;
  hasItem: boolean;
  hasMcqOption: boolean;
  hasModelAnswer: boolean;
}

export type PublishPlan =
  | { action: 'publish'; count: number }
  | { action: 'noop'; count: number }
  | { action: 'refuse'; problems: string[] };

/** The child row each question type needs before it can go live (mirrors the importer). */
function missingChildRow(item: PublishCandidate): boolean {
  return item.type === 'MULTIPLE_CHOICE' || item.type === 'SHORT_ANSWER'
    ? !item.hasMcqOption
    : !item.hasModelAnswer;
}

/**
 * Decides whether a whole paper may be published. Pure: counts only, never question text.
 * Refuses an empty paper, a partly-published paper, any slot that is not a clean draft, and any
 * slot missing its options/model-answer row. A fully-published paper is a no-op.
 */
export function planPublish(items: readonly PublishCandidate[]): PublishPlan {
  if (items.length === 0) {
    return { action: 'refuse', problems: ['The exam has no items.'] };
  }
  const published = items.filter((item) => item.hasItem).length;
  if (published === items.length) return { action: 'noop', count: items.length };
  if (published > 0) {
    return {
      action: 'refuse',
      problems: [
        `The paper is partly published (${published} of ${items.length} items). Resolve it by hand.`,
      ],
    };
  }
  const problems: string[] = [];
  const notDraft = items.filter((item) => !item.hasDraft).length;
  if (notDraft > 0) problems.push(`${notDraft} item(s) have no draft row to approve.`);
  const noChild = items.filter(missingChildRow).length;
  if (noChild > 0) problems.push(`${noChild} item(s) are missing their options or model answer.`);
  return problems.length > 0
    ? { action: 'refuse', problems }
    : { action: 'publish', count: items.length };
}

/** Host part of a connection string (never credentials); `unknown` if it cannot be parsed. */
export function connectionHost(connectionString: string | undefined): string {
  if (!connectionString) return 'unknown';
  try {
    return new URL(connectionString).hostname || 'unknown';
  } catch {
    return 'unknown';
  }
}

/** True for a loopback host, where no `--yes` confirmation is needed. */
export function isLocalHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

export interface PublishArgs {
  exam: string;
  approvedBy: string;
  dryRun: boolean;
  yes: boolean;
}

/** Parses `--exam "<name>" --approved-by "<who>" [--dry-run] [--yes]`; throws on missing values. */
export function parsePublishArgs(argv: readonly string[]): PublishArgs {
  const value = (flag: string): string => {
    const at = argv.indexOf(flag);
    const next = at >= 0 ? argv[at + 1] : undefined;
    return next && !next.startsWith('--') ? next.trim() : '';
  };
  const exam = value('--exam');
  const approvedBy = value('--approved-by');
  if (!exam || !approvedBy) {
    throw new Error(
      'Usage: publish-simulation-exam.ts --exam "<name>" --approved-by "<who>" [--dry-run] [--yes]',
    );
  }
  return { exam, approvedBy, dryRun: argv.includes('--dry-run'), yes: argv.includes('--yes') };
}

/** The slice of a Prisma transaction client the publish write needs. */
export interface PublishTx {
  questionDraft: {
    deleteMany: (args: { where: { id: { in: string[] }; status: 'DRAFT' } }) => Promise<{
      count: number;
    }>;
  };
  questionItem: { createMany: (args: { data: { id: string }[] }) => Promise<unknown> };
}

/**
 * The approval write for exactly these question ids: remove each DRAFT `QuestionDraft`, create its
 * `QuestionItem` (what `ReviewQueueService.approve` does). Touches nothing outside `ids`; throws
 * (so the surrounding transaction rolls back) if any draft is no longer a DRAFT.
 */
export async function publishQuestions(tx: PublishTx, ids: string[]): Promise<void> {
  const removed = await tx.questionDraft.deleteMany({
    where: { id: { in: ids }, status: 'DRAFT' },
  });
  if (removed.count !== ids.length) {
    throw new Error('A draft changed while publishing. Nothing was written.');
  }
  await tx.questionItem.createMany({ data: ids.map((id) => ({ id })) });
}
