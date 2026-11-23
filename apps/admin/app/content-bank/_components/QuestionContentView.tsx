import type { ContentBankItemContent, PracticeItemContext } from '@topsprep/types';
import { isDiagramKind, PRACTICAL_KIND_LABELS, type PracticalKindValue } from '@topsprep/types';
import { DrawioCanvas, ExampleCodeBlock, PB_CHIP, PB_CHIP_TONE } from '@topsprep/ui';
import type { ReactNode } from 'react';
import { STUDENT_APP_URL } from '../../../lib/env';

const SECTION_LABEL = 'text-[11px] font-bold tracking-wide text-pb-muted uppercase';

/** A labelled block of the question body. */
function Section({ label, children }: { label: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2">
      <h3 className={SECTION_LABEL}>{label}</h3>
      {children}
    </section>
  );
}

function Prose({ children }: { children: string }): React.JSX.Element {
  return <p className="text-sm leading-relaxed whitespace-pre-line text-pb-ink">{children}</p>;
}

/**
 * @description A Practical Playground item's kind and model answer, read-only: the model diagram
 * in a view-only draw.io canvas, or the model code as plain text (never rendered as HTML).
 */
function PracticalModel({
  itemId,
  kind,
  modelDiagramXml,
  modelCode,
}: {
  itemId: string;
  kind: PracticalKindValue;
  modelDiagramXml?: string;
  modelCode: string;
}): React.JSX.Element {
  return (
    <>
      <Section label="Practical task">
        <p className="text-sm font-semibold text-pb-ink">{PRACTICAL_KIND_LABELS[kind]}</p>
      </Section>
      <Section label="Model answer">
        {isDiagramKind(kind) ? (
          modelDiagramXml ? (
            // The canvas reads its diagram once, so a different kind or diagram restarts it.
            <DrawioCanvas
              key={`${itemId}-${kind}`}
              value={modelDiagramXml}
              onChange={() => {}}
              readOnly
              kind={kind}
              height={360}
            />
          ) : (
            <p className="text-sm text-pb-muted italic">No model diagram yet.</p>
          )
        ) : (
          <pre className="max-h-80 overflow-auto rounded-xl border border-pb-border bg-pb-surface-2 p-3 font-mono text-xs whitespace-pre text-pb-ink">
            {modelCode}
          </pre>
        )}
      </Section>
    </>
  );
}

/**
 * @description The answer side of a question, laid out per type: MCQ options with the correct one
 * marked, Identification answers with their accepted aliases, Coding test cases, the reference
 * diagram source, or a Case analysis rubric. Read-only — the View question modal has no editing.
 * Used by the Content Bank's View question pop-up and the Review queue.
 * @param props - The question's content, with its answer keys.
 */
export function QuestionContentView({
  content,
  itemId,
}: {
  content: ContentBankItemContent;
  /** The question's id — restarts the read-only diagram viewer when another question opens. */
  itemId: string;
}): React.JSX.Element {
  switch (content.type) {
    case 'multiple-choice':
      return (
        <Section label="Options">
          <ul className="flex flex-col gap-2">
            {content.options.map((option, index) => {
              const isCorrect = option === content.answer;
              return (
                <li
                  key={index}
                  className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 ${
                    isCorrect ? 'border-pb-green-500 bg-pb-green-50' : 'border-pb-border'
                  }`}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-pb-surface-3 text-xs font-bold text-pb-ink">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5 text-sm text-pb-ink">{option}</span>
                  {isCorrect ? (
                    <span className={`${PB_CHIP} ${PB_CHIP_TONE.building}`}>Correct answer</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Section>
      );

    case 'short-answer':
      return (
        <Section label={`Accepted answers · ${content.shortAnswer.answers.length} blank(s)`}>
          <ul className="flex flex-col gap-2">
            {content.shortAnswer.answers.map((answer, index) => (
              <li key={index} className="rounded-xl border border-pb-border px-3 py-2.5">
                <p className="text-sm font-semibold text-pb-ink">{answer}</p>
              </li>
            ))}
          </ul>
        </Section>
      );

    case 'description':
      return (
        <Section label="Model answer">
          <Prose>{content.description.modelAnswerText}</Prose>
        </Section>
      );

    case 'critical-thinking':
      return (
        <>
          {content.practicalKind ? (
            <PracticalModel
              itemId={itemId}
              kind={content.practicalKind}
              modelDiagramXml={content.modelDiagramXml}
              modelCode={content.criticalThinking.modelAnswerText}
            />
          ) : (
            <Section label="Model answer">
              <Prose>{content.criticalThinking.modelAnswerText}</Prose>
            </Section>
          )}
          <Section label={`Score · ${content.criticalThinkingScore} points`}>
            <p className="text-sm text-pb-muted">
              Graded by AI against the model answer above, to one fixed standard.
            </p>
          </Section>
        </>
      );
  }
}

/**
 * @description The question's context block (code, table or image) as students see it. A
 * site-relative image path is served by the Student app, so it's loaded from there.
 * @param props - The question's context block, or `null`/absent when it has none.
 */
export function QuestionContextView({
  context,
}: {
  context?: PracticeItemContext | null;
}): React.JSX.Element | null {
  if (!context) return null;
  const shown =
    context.type === 'image' && context.imageUrl.startsWith('/')
      ? { ...context, imageUrl: `${STUDENT_APP_URL}${context.imageUrl}` }
      : context;
  // `ExampleCodeBlock` carries its own "Context" tag, so no `Section` heading on top of it.
  return <ExampleCodeBlock context={shown} className="mt-2" />;
}

export { Section as QuestionSection, Prose as QuestionProse };
