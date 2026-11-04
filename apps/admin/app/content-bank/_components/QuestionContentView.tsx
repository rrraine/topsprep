import type { ContentBankItemContent } from '@topsprep/types';
import { PB_CHIP, PB_CHIP_TONE } from '@topsprep/ui';
import type { ReactNode } from 'react';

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
 * @description The answer side of a question, laid out per type: MCQ options with the correct one
 * marked, Identification answers with their accepted aliases, Coding test cases, the reference
 * diagram source, or a Case analysis rubric. Read-only — the View question modal has no editing.
 * Used by the Content Bank's View question pop-up and the Review queue.
 * @param props - The question's content, with its answer keys.
 */
export function QuestionContentView({
  content,
}: {
  content: ContentBankItemContent;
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
          <Section label="Model answer">
            <Prose>{content.criticalThinking.modelAnswerText}</Prose>
          </Section>
          <Section label={`Score · ${content.criticalThinkingScore} points`}>
            <p className="text-sm text-pb-muted">
              Graded by AI against the model answer above, to one fixed standard.
            </p>
          </Section>
        </>
      );
  }
}

export { Section as QuestionSection, Prose as QuestionProse };
