/** One Practical Playground pool item, as the routing below reads it. */
export interface PlaygroundPoolItem {
  id: string;
  /** A fill-in-the-blank code item (`isCodeBlankItem`). */
  codeBlank: boolean;
}

/**
 * @description Orders the Practical Playground's remaining pool so every run serves a
 * fill-in-the-blank code item: when none has been served yet this session (`excludedItemIds`
 * holds the answered and already-served ids), one of the available ones, picked at random, moves
 * to the front. The rest keep their order. A bank without one leaves the pool as it is.
 * @param available - Pool items not yet served or answered this session, in pool order.
 * @param excludedItemIds - Items already answered or served this session.
 * @param codeBlankIds - Every fill-in-the-blank code item in the whole pool.
 */
export function withCodeBlankFirst<T extends PlaygroundPoolItem>(
  available: T[],
  excludedItemIds: ReadonlySet<string>,
  codeBlankIds: ReadonlySet<string>,
  random: () => number,
): T[] {
  for (const id of excludedItemIds) {
    if (codeBlankIds.has(id)) return available;
  }
  const choices = available.filter((item) => item.codeBlank);
  if (choices.length === 0) return available;
  const chosen = choices[Math.floor(random() * choices.length)]!;
  return [chosen, ...available.filter((item) => item !== chosen)];
}
