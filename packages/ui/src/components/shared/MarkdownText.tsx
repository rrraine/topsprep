import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  remarkCircledLetters,
  remarkInlineCodeChips,
  toStudentQuestionText,
} from '../../lib/question-text';

export interface MarkdownTextProps {
  /** Markdown source — e.g. `Question.aiExplanationText`, `ContextBlockImage.altText`,
   *  `Section`/`Subsection.description`. These are all authored as Markdown and must never reach
   *  the screen as raw `**`/`-`/`##` syntax. */
  readonly text: string;
  readonly className?: string;
  /** Student-facing question text: shows `[Example]` for the stored `[Context]` token and puts
   *  circled letters (Ⓐ Ⓑ Ⓒ) on a background rectangle. Leave off for admin authoring screens. */
  readonly questionText?: boolean;
  /** Example-block content: inline-code spans render as colored rectangular chips. */
  readonly chips?: boolean;
}

/**
 * @description Renders authored Markdown (bold, lists, tables, headings, fenced code, links) into
 * its formatted form, styled with this app's own `pb-*` design tokens rather than a generic
 * typography plugin. GFM (`remark-gfm`) covers tables and the straight `- `/`1. ` list syntax the
 * content bank's authored text already uses.
 */
export function MarkdownText({
  text,
  className = '',
  questionText = false,
  chips = false,
}: MarkdownTextProps): React.JSX.Element {
  return (
    <div
      className={`[&_a]:text-pb-action [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-pb-border [&_blockquote]:pl-3 [&_blockquote]:text-pb-muted [&_code]:rounded [&_code]:bg-pb-surface-2 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:mt-2 [&_h1]:text-[1.05em] [&_h1]:font-bold [&_h2]:mt-2 [&_h2]:text-[1.05em] [&_h2]:font-bold [&_h3]:mt-2 [&_h3]:text-[1em] [&_h3]:font-bold [&_hr]:my-2 [&_hr]:border-pb-border [&_li]:mt-1.5 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-3 [&_p:first-child]:mt-0 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-pb-surface-2 [&_pre]:p-2.5 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-pb-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-pb-border [&_th]:bg-pb-surface-2 [&_th]:px-2 [&_th]:py-1 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[
          remarkGfm,
          ...(questionText ? [remarkCircledLetters] : []),
          ...(chips ? [remarkInlineCodeChips] : []),
        ]}
      >
        {questionText ? toStudentQuestionText(text) : text}
      </ReactMarkdown>
    </div>
  );
}
