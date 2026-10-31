import type { ContentBankItemContent } from '@topsprep/types';
import { PB_CHIP, PB_CHIP_TONE } from '@topsprep/ui';
import type { ReactNode } from 'react';

const SECTION_LABEL = 'text-[11px] font-bold tracking-wide text-pb-muted uppercase';
const CODE_BLOCK =
  'max-h-48 overflow-auto rounded-xl bg-pb-surface-3 px-3 py-2 font-mono text-xs whitespace-pre-wrap text-pb-ink';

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

/** Optional context paragraph some question types show above the question. */
function Scenario({ scenario }: { scenario: string | null }): React.JSX.Element | null {
  if (!scenario) return null;
  return (
    <Section label="Scenario">
      <Prose>{scenario}</Prose>
    </Section>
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
}: {
  content: ContentBankItemContent;
}): React.JSX.Element {
  switch (content.type) {
    case 'multiple-choice':
      return (
        <Section label="Options">
          <ul className="flex flex-col gap-2">
            {content.options.map((option) => {
              const isCorrect = option.id === content.answer;
              return (
                <li
                  key={option.id}
                  className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 ${
                    isCorrect ? 'border-pb-green-500 bg-pb-green-50' : 'border-pb-border'
                  }`}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-pb-surface-3 text-xs font-bold text-pb-ink">
                    {option.id}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5 text-sm text-pb-ink">{option.text}</span>
                  {isCorrect ? (
                    <span className={`${PB_CHIP} ${PB_CHIP_TONE.building}`}>Correct answer</span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Section>
      );

    case 'short-answer': {
      const data = content.shortAnswer;
      if (data.subtype === 'WRITTEN') {
        return (
          <Section label="Answer">
            <p className="text-sm text-pb-muted">
              Written answer, graded against the explanation below.
            </p>
          </Section>
        );
      }
      return (
        <Section label={`Accepted answers · students give ${data.requiredCount}`}>
          <ul className="flex flex-col gap-2">
            {data.answers.map((answer) => (
              <li key={answer.id} className="rounded-xl border border-pb-border px-3 py-2.5">
                <p className="text-sm font-semibold text-pb-ink">{answer.text}</p>
                {answer.aliases.length > 0 ? (
                  <p className="pt-0.5 text-xs text-pb-muted">
                    Also accepted: {answer.aliases.join(', ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      );
    }

    case 'description':
      return (
        <>
          <Scenario scenario={content.description.scenario} />
          <Section label="Grading">
            <p className="text-sm text-pb-ink">
              Graded against the model answer (the explanation below), at{' '}
              <span className="font-semibold">{content.description.leniencyLevel}</span> leniency.
            </p>
          </Section>
        </>
      );

    case 'performance': {
      const data = content.performance;
      if (data.subtype === 'CODING') {
        return (
          <>
            <Scenario scenario={data.scenario} />
            <Section label={`Test cases · ${data.totalScore} points`}>
              <ul className="flex flex-col gap-2">
                {data.testCases.map((testCase, index) => (
                  <li
                    key={index}
                    className="flex flex-col gap-2 rounded-xl border border-pb-border p-3"
                  >
                    <p className="text-xs font-semibold text-pb-ink">
                      {testCase.name || `Test case ${index + 1}`}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[11px] text-pb-muted">Input</span>
                        <pre className={CODE_BLOCK}>{testCase.stdin || '(none)'}</pre>
                      </div>
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[11px] text-pb-muted">Expected output</span>
                        <pre className={CODE_BLOCK}>{testCase.expectedOutput}</pre>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        );
      }
      if (data.subtype === 'UML_DIAGRAM') {
        return (
          <>
            <Scenario scenario={data.scenario} />
            <Section label={`Reference diagram · ${data.totalScore} points`}>
              <p className="text-sm text-pb-ink">
                {data.referenceDiagram.fileName}{' '}
                <span className="text-pb-muted">({data.referenceDiagram.format})</span>
              </p>
              <details className="rounded-xl border border-pb-border px-3 py-2">
                <summary className="cursor-pointer text-xs font-semibold text-pb-ink">
                  Show source
                </summary>
                <pre className={`${CODE_BLOCK} mt-2`}>{data.referenceDiagram.content}</pre>
              </details>
            </Section>
          </>
        );
      }
      return (
        <>
          <Scenario scenario={data.scenario} />
          <Section label="Model answer">
            <Prose>{data.modelAnswer}</Prose>
          </Section>
          <Section
            label={`Rubric · ${data.rubric.maxPoints} points · ${data.rubric.gradingLevel} grading`}
          >
            <ul className="flex flex-col gap-2">
              {data.rubric.criteria.map((criterion) => (
                <li key={criterion.id} className="rounded-xl border border-pb-border px-3 py-2.5">
                  <details>
                    <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-pb-ink">
                      <span className="min-w-0">{criterion.label}</span>
                      <span className="shrink-0 text-xs text-pb-muted">{criterion.points} pts</span>
                    </summary>
                    <dl className="grid gap-1.5 pt-2 text-xs sm:grid-cols-[7rem_1fr]">
                      {(
                        [
                          ['Excellent', criterion.excellent],
                          ['Satisfactory', criterion.satisfactory],
                          ['Unsatisfactory', criterion.unsatisfactory],
                          ['Poor', criterion.poor],
                          ['Incorrect', criterion.incorrect],
                        ] as const
                      ).map(([level, text]) => (
                        <div key={level} className="contents">
                          <dt className="font-semibold text-pb-muted">{level}</dt>
                          <dd className="text-pb-ink">{text}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
          </Section>
        </>
      );
    }
  }
}

export { Section as QuestionSection, Prose as QuestionProse };
