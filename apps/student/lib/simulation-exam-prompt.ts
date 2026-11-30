/**
 * The Simulation Exam stores a multi-part question (e.g. Question 9 = 3 parts) as separate
 * questions that each repeat the same introduction before their own sub-question. The screen shows
 * that introduction once, as the main question, and each part's own text as a sub-question.
 */

/** A multi-part question's prompts split into the shared main question and each sub-question. */
export interface SplitPartPrompts {
  /** The leading paragraphs every part has in common ('' when they share none). */
  readonly stem: string;
  /** Each part's own text, in part order — never empty. */
  readonly statements: string[];
}

function paragraphsOf(prompt: string): string[] {
  return prompt
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

/**
 * @description Splits the prompts of one question's parts into the paragraphs they all start with
 * (the main question, shown once) and what is left of each (its sub-question). At least one
 * paragraph is always left for every part, so a part can never end up with no text of its own. One
 * prompt, or prompts that share no opening paragraph, come back whole with an empty stem.
 */
export function splitPartPrompts(prompts: readonly string[]): SplitPartPrompts {
  const split = prompts.map(paragraphsOf);
  const shortest = Math.min(...split.map((paragraphs) => paragraphs.length));
  let shared = 0;
  if (split.length > 1) {
    while (
      shared < shortest - 1 &&
      split.every((paragraphs) => paragraphs[shared] === split[0]![shared])
    ) {
      shared += 1;
    }
  }
  return {
    stem: (split[0] ?? []).slice(0, shared).join('\n\n'),
    statements: split.map((paragraphs, index) =>
      paragraphs.length > 0 ? paragraphs.slice(shared).join('\n\n') : (prompts[index] ?? ''),
    ),
  };
}
