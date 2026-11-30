/**
 * Grouping and labels for the Simulation Exam's original TOPCIT question numbers. The paper stores
 * some numbers as several questions ("parts", e.g. Question 19 = 3 parts); the screen lists, steps
 * and scores by number, and switches between a number's parts with Question 1 | Question 2 buttons.
 */

/** One paper slot as far as numbering goes (a practice item or a paper slot). */
export interface NumberedSlotInput {
  readonly displayNumber?: number;
  readonly partNumber?: number | null;
  readonly points: number;
}

/** One original question number and the paper slots (0-based, paper order) that make it up. */
export interface NumberedQuestion {
  readonly number: number;
  readonly slotIndexes: number[];
  /** The number's total points: the sum of its parts. */
  readonly points: number;
}

/** Where a paper slot sits: its number (0-based in the number list) and part (0-based). */
export interface SlotLocation {
  readonly groupIndex: number;
  readonly partIndex: number;
}

export type NumberAnsweredState = 'none' | 'partial' | 'complete';

function roundPoints(points: number): number {
  return Math.round(points * 100) / 100;
}

/**
 * @description Groups paper slots by their original question number, keeping paper order. Slots
 * of one number are adjacent (the importer enforces it), so a new group starts whenever the number
 * changes. A slot without a number (an older paper) is its own question, numbered after the last.
 */
export function groupByDisplayNumber(slots: readonly NumberedSlotInput[]): NumberedQuestion[] {
  const groups: { number: number; slotIndexes: number[]; points: number }[] = [];
  slots.forEach((slot, index) => {
    const last = groups[groups.length - 1];
    if (slot.displayNumber !== undefined && last && last.number === slot.displayNumber) {
      last.slotIndexes.push(index);
      last.points = roundPoints(last.points + slot.points);
      return;
    }
    groups.push({
      number: slot.displayNumber ?? (last ? last.number + 1 : 1),
      slotIndexes: [index],
      points: slot.points,
    });
  });
  return groups;
}

/** Whether none, some or all of a number's parts are answered. */
export function numberAnsweredState(
  group: NumberedQuestion,
  answeredIndexes: ReadonlySet<number>,
): NumberAnsweredState {
  const answered = group.slotIndexes.filter((index) => answeredIndexes.has(index)).length;
  if (answered === 0) return 'none';
  return answered === group.slotIndexes.length ? 'complete' : 'partial';
}

/**
 * @description The question list's per-number state, by group index: fully answered numbers,
 * partly answered ones, and numbers with any flagged part.
 */
export function numberIndexSets(
  groups: readonly NumberedQuestion[],
  answeredIndexes: ReadonlySet<number>,
  flaggedIndexes: ReadonlySet<number>,
): { complete: Set<number>; partial: Set<number>; flagged: Set<number> } {
  const complete = new Set<number>();
  const partial = new Set<number>();
  const flagged = new Set<number>();
  groups.forEach((group, groupIndex) => {
    const state = numberAnsweredState(group, answeredIndexes);
    if (state === 'complete') complete.add(groupIndex);
    else if (state === 'partial') partial.add(groupIndex);
    if (group.slotIndexes.some((index) => flaggedIndexes.has(index))) flagged.add(groupIndex);
  });
  return { complete, partial, flagged };
}

/** The number and part a paper slot belongs to; the first number for an unknown slot. */
export function locateSlot(groups: readonly NumberedQuestion[], slotIndex: number): SlotLocation {
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
    const partIndex = groups[groupIndex]!.slotIndexes.indexOf(slotIndex);
    if (partIndex !== -1) return { groupIndex, partIndex };
  }
  return { groupIndex: 0, partIndex: 0 };
}

/** Previous/Next across numbers: one step, stopping at the first and last number. */
export function stepNumber(groupIndex: number, delta: number, count: number): number {
  return Math.max(0, Math.min(count - 1, groupIndex + delta));
}

/**
 * @description The paper slot to show when a number is opened: the part last viewed on it (when
 * it has that part), otherwise its first unanswered part, otherwise its first part.
 */
export function openSlotOfNumber(
  group: NumberedQuestion,
  answeredIndexes: ReadonlySet<number>,
  lastPartIndex?: number,
): number {
  if (lastPartIndex !== undefined) {
    const remembered = group.slotIndexes[lastPartIndex];
    if (remembered !== undefined) return remembered;
  }
  return group.slotIndexes.find((index) => !answeredIndexes.has(index)) ?? group.slotIndexes[0]!;
}

/** Where a resumed attempt opens: the first unanswered part of the first unfinished number, or
 *  the last number when everything is answered. */
export function resumeTarget(
  groups: readonly NumberedQuestion[],
  answeredIndexes: ReadonlySet<number>,
): SlotLocation {
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
    const partIndex = groups[groupIndex]!.slotIndexes.findIndex(
      (index) => !answeredIndexes.has(index),
    );
    if (partIndex !== -1) return { groupIndex, partIndex };
  }
  return { groupIndex: Math.max(0, groups.length - 1), partIndex: 0 };
}

/** The parts (0-based within the number) whose paper slot passes `test`, e.g. the answered ones. */
export function partIndexSet(
  group: NumberedQuestion,
  test: (slotIndex: number) => boolean,
): Set<number> {
  const parts = new Set<number>();
  group.slotIndexes.forEach((slotIndex, partIndex) => {
    if (test(slotIndex)) parts.add(partIndex);
  });
  return parts;
}

/** A part's grading as far as its Part button goes. */
export interface PartGrading {
  readonly status: string;
  readonly pointsAwarded?: number | null;
}

/**
 * @description Each graded part's verdict for its Part button (0-based part → scored anything).
 * Parts not graded yet, or whose AI grading failed (`ungraded`), have no entry.
 */
export function partVerdicts(
  group: NumberedQuestion,
  gradingOf: (slotIndex: number) => PartGrading | null | undefined,
): Map<number, boolean> {
  const verdicts = new Map<number, boolean>();
  group.slotIndexes.forEach((slotIndex, partIndex) => {
    const grading = gradingOf(slotIndex);
    if (!grading || grading.status === 'ungraded') return;
    verdicts.set(partIndex, (grading.pointsAwarded ?? 0) > 0);
  });
  return verdicts;
}

/** "Subquestion 2". */
export function partLabel(partNumber: number): string {
  return `Subquestion ${partNumber}`;
}

/** "30 points" / "1 point". */
export function pointsLabel(points: number): string {
  return `${points} ${points === 1 ? 'point' : 'points'}`;
}

/** "Question 19 of 20". */
export function questionProgressLabel(number: number, count: number): string {
  return `Question ${number} of ${count}`;
}

/** "20 questions · 520 points" — the paper by its original numbers. */
export function paperSummaryLabel(numberedCount: number, totalPoints: number): string {
  return `${numberedCount} ${numberedCount === 1 ? 'question' : 'questions'} · ${pointsLabel(
    totalPoints,
  )}`;
}

/** A question-list row's type text: the item type for one part, "3 parts" for several. */
export function numberRowTypeLabel(partTypeLabels: readonly string[]): string {
  return partTypeLabels.length > 1 ? `${partTypeLabels.length} parts` : (partTypeLabels[0] ?? '');
}

/** One results row as far as numbering goes. */
export interface ResultRowInput {
  readonly index: number;
  readonly displayNumber?: number;
  readonly partNumber?: number | null;
  readonly points: number;
  readonly maxPoints: number;
}

/** One original number on the results page: its rows (parts) and subtotal. */
export interface ResultNumberGroup<T> {
  readonly number: number;
  readonly rows: T[];
  readonly points: number;
  readonly maxPoints: number;
}

/**
 * @description Groups results rows by original question number (adjacent rows sharing one), with
 * the earned and maximum subtotal. Rows without a number (non-simulation sessions) stay one entry
 * each, numbered by their own index.
 */
export function groupResultRows<T extends ResultRowInput>(
  rows: readonly T[],
): ResultNumberGroup<T>[] {
  const groups: { number: number; rows: T[]; points: number; maxPoints: number }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (row.displayNumber !== undefined && last && last.number === row.displayNumber) {
      last.rows.push(row);
      last.points = roundPoints(last.points + row.points);
      last.maxPoints = roundPoints(last.maxPoints + row.maxPoints);
      continue;
    }
    groups.push({
      number: row.displayNumber ?? row.index,
      rows: [row],
      points: row.points,
      maxPoints: row.maxPoints,
    });
  }
  return groups;
}

/** "Question 19 — 62 / 100 pts". */
export function resultSubtotalLabel(group: ResultNumberGroup<unknown>): string {
  return `Question ${group.number} — ${group.points} / ${group.maxPoints} pts`;
}

/** A results row's number tile: "19.2" for a part, "19" for a single question, else its index. */
export function resultTileLabel(row: {
  index: number;
  displayNumber?: number;
  partNumber?: number | null;
}): string {
  const number = row.displayNumber ?? row.index;
  return row.partNumber ? `${number}.${row.partNumber}` : String(number);
}

/** A results row's own status (`SessionResultItem.status`). */
export type ResultRowStatus = 'right' | 'wrong' | 'self' | 'unanswered';

/** The Results page's filter ids. */
export type ResultFilter = 'all' | 'right' | 'wrong';

/** A results row as far as counting and filtering by number goes. */
export interface StatusedResultRow extends ResultRowInput {
  readonly status: ResultRowStatus;
}

/**
 * @description One original number's status from its parts' statuses. Rules, chosen to surprise
 * the student least:
 * - `right`: every gradable part is right. Parts that are self-checked (`self`: the AI could not
 *   grade them, e.g. a diagram) are left out of the decision, so they never turn a number wrong.
 * - `unanswered`: no part was answered.
 * - `wrong` (shown as "missed"): anything else, i.e. at least one part is wrong or unanswered. A
 *   number with only some parts right is therefore missed, not correct.
 * - `self`: every part is self-checked.
 * A single-part number (or a row of a non-simulation session) is simply its own status.
 */
export function resultNumberStatus(rows: readonly { status: ResultRowStatus }[]): ResultRowStatus {
  if (rows.every((row) => row.status === 'unanswered')) return 'unanswered';
  const gradable = rows.filter((row) => row.status !== 'self');
  if (gradable.length === 0) return 'self';
  return gradable.every((row) => row.status === 'right') ? 'right' : 'wrong';
}

/** Whether a number of this status shows under a filter; Wrong also holds unanswered numbers. */
function statusMatchesFilter(status: ResultRowStatus, filter: ResultFilter | string): boolean {
  if (filter === 'all') return true;
  if (filter === 'wrong') return status === 'wrong' || status === 'unanswered';
  return status === filter;
}

/**
 * @description The Results filter chips' counts by original number (parts count once; a
 * non-simulation row counts as one). `wrong` includes `unanswered`, like the filter itself.
 */
export function countResultNumbers(rows: readonly StatusedResultRow[]): {
  all: number;
  right: number;
  wrong: number;
  unanswered: number;
} {
  const counts = { all: 0, right: 0, wrong: 0, unanswered: 0 };
  for (const group of groupResultRows(rows)) {
    const status = resultNumberStatus(group.rows);
    counts.all += 1;
    if (status === 'right') counts.right += 1;
    if (status === 'wrong' || status === 'unanswered') counts.wrong += 1;
    if (status === 'unanswered') counts.unanswered += 1;
  }
  return counts;
}

/** The rows of every number that matches the filter, parts kept together and in paper order. */
export function filterResultRowsByNumber<T extends StatusedResultRow>(
  rows: readonly T[],
  filter: ResultFilter | string,
): T[] {
  return groupResultRows(rows)
    .filter((group) => statusMatchesFilter(resultNumberStatus(group.rows), filter))
    .flatMap((group) => group.rows);
}

/**
 * @description Where a row's number sits in a (filtered) row list, counted by number: 1-based
 * `position` of the number out of `total` numbers. Falls back to the first number for an unknown
 * row index.
 */
export function numberPosition(
  rows: readonly ResultRowInput[],
  rowIndex: number,
): { position: number; total: number } {
  const groups = groupResultRows(rows);
  const found = groups.findIndex((group) => group.rows.some((row) => row.index === rowIndex));
  return { position: found === -1 ? 1 : found + 1, total: groups.length };
}
