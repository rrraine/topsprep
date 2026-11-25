/** The token authors write in a question's text to point at its context block. Stored as-is
 *  (the server enforces it); students see TOPCIT's own word instead. */
const STORED_CONTEXT_TOKEN = /\[Context\]/g;
const DISPLAYED_CONTEXT_TOKEN = '[Example]';

const FENCE = /^(\s*)(```|~~~)/;

/** Applies `transform` to every line outside a fenced code block, leaving fenced code verbatim. */
function mapOutsideFences(text: string, transform: (segment: string) => string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let buffer: string[] = [];
  let fence: string | null = null;
  const flush = (): void => {
    if (buffer.length > 0) out.push(transform(buffer.join('\n')));
    buffer = [];
  };
  for (const line of lines) {
    const match = FENCE.exec(line);
    if (fence === null && match) {
      flush();
      fence = match[2]!;
      out.push(line);
    } else if (fence !== null) {
      out.push(line);
      if (match && match[2] === fence) fence = null;
    } else {
      buffer.push(line);
    }
  }
  flush();
  return out.join('\n');
}

/**
 * @description Display-only rewrite of a question's text for students: the stored `[Context]`
 * reference reads `[Example]`. Fenced code blocks are left untouched. Never use the result for
 * anything the server validates — admin authoring keeps `[Context]`.
 */
export function toStudentQuestionText(text: string): string {
  return mapOutsideFences(text, (segment) =>
    segment.replace(STORED_CONTEXT_TOKEN, DISPLAYED_CONTEXT_TOKEN),
  );
}

/** Unicode circled letters Ⓐ-Ⓩ (U+24B6-24CF) and ⓐ-ⓩ (U+24D0-24E9). */
const CIRCLED_LETTER = /[Ⓐ-ⓩ]/;
const CIRCLED_LETTERS_GLOBAL = /[Ⓐ-ⓩ]+/g;

export type CircledSegment = { kind: 'text' | 'circled'; value: string };

/**
 * @description Splits plain text into runs of ordinary text and circled letters, so the renderer
 * can put each circled letter on a background rectangle. Adjacent circled letters (Ⓐ Ⓑ) stay
 * separate segments; a text with none comes back as one text segment.
 */
export function splitCircledLetters(text: string): CircledSegment[] {
  if (!CIRCLED_LETTER.test(text)) return text ? [{ kind: 'text', value: text }] : [];
  const segments: CircledSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(CIRCLED_LETTERS_GLOBAL)) {
    if (match.index! > last) segments.push({ kind: 'text', value: text.slice(last, match.index) });
    for (const letter of match[0]) segments.push({ kind: 'circled', value: letter });
    last = match.index! + match[0].length;
  }
  if (last < text.length) segments.push({ kind: 'text', value: text.slice(last) });
  return segments;
}

interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
  data?: { hName?: string; hProperties?: Record<string, unknown> };
}

/** Tailwind classes for the rectangle behind a circled letter. */
export const CIRCLED_LETTER_CLASS =
  'mx-0.5 inline-block rounded-md bg-pb-surface-3 px-1.5 py-0.5 align-baseline font-semibold leading-none text-pb-ink';

/**
 * @description A remark plugin: wraps circled letters in plain text nodes as a styled `<span>`.
 * Code (fenced or inline) is a different node type, so letters inside it are never touched.
 */
export function remarkCircledLetters(): (tree: MdastNode) => void {
  const walk = (node: MdastNode): void => {
    if (!node.children) return;
    const next: MdastNode[] = [];
    for (const child of node.children) {
      if (child.type === 'text' && typeof child.value === 'string') {
        for (const segment of splitCircledLetters(child.value)) {
          next.push(
            segment.kind === 'text'
              ? { type: 'text', value: segment.value }
              : {
                  type: 'emphasis',
                  data: { hName: 'span', hProperties: { className: CIRCLED_LETTER_CLASS } },
                  children: [{ type: 'text', value: segment.value }],
                },
          );
        }
      } else {
        walk(child);
        next.push(child);
      }
    }
    node.children = next;
  };
  return walk;
}

/** Tailwind classes for a candidate-word chip (an inline-code span inside an Example block). The
 *  green fill is a literal `bg-pb-green-100` class so the dark-mode re-scoping rule applies. */
export const CHIP_CLASS =
  'm-0.5 inline-block rounded-md border border-pb-green-200 bg-pb-green-100 px-2.5 py-1 align-middle text-[0.92em] font-semibold leading-snug break-words text-pb-green-700';

/**
 * @description A remark plugin: turns inline-code spans (backticks, not fenced blocks) into
 * colored rectangular chips — the content convention for an Example block's candidate list.
 */
export function remarkInlineCodeChips(): (tree: MdastNode) => void {
  const walk = (node: MdastNode): void => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'inlineCode' && typeof child.value === 'string') {
        return {
          type: 'emphasis',
          data: { hName: 'span', hProperties: { className: CHIP_CLASS } },
          children: [{ type: 'text', value: child.value }],
        };
      }
      walk(child);
      return child;
    });
  };
  return walk;
}
