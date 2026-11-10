const SUB_HEADER = /^Question (\d+):\n/;

/** Saves the parts as one readable string — `Question 1:\n…\n\nQuestion 2:\n…` — so grading and
 *  anyone reading the saved answer can tell the parts apart. Shared by the student UI (saving the
 *  draft) and the server (deterministic length validation, model-answer labelling) so both read
 *  the same convention. */
export function encodeSubAnswers(parts: readonly string[]): string {
  if (parts.every((part) => part.trim().length === 0)) return '';
  return parts.map((part, index) => `Question ${index + 1}:\n${part}`).join('\n\n');
}

/** Reads a saved value back into exactly `count` parts. A value that isn't in the encoded shape
 *  (e.g. written before this question had parts) lands in the first part. */
export function decodeSubAnswers(value: string, count: number): string[] {
  const parts = Array.from({ length: count }, () => '');
  if (!value) return parts;
  if (!SUB_HEADER.test(value)) {
    parts[0] = value;
    return parts;
  }
  const chunks = value.split(/\n\n(?=Question \d+:\n)/);
  for (const chunk of chunks) {
    const match = SUB_HEADER.exec(chunk);
    if (!match) continue;
    const index = Number(match[1]) - 1;
    if (index >= 0 && index < count) parts[index] = chunk.slice(match[0].length);
  }
  return parts;
}
