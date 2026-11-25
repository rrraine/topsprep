'use client';

import {
  CODE_ANSWER_MAX_CHARS,
  PRACTICAL_CODE_LANGUAGES,
  PRACTICAL_KIND_LABELS,
  type PracticalCodeLanguage,
  type PracticeCodeQuestion,
} from '@topsprep/types';
import { MarkdownText } from '../shared/MarkdownText';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';
import { ExampleCodeBlock } from './ExampleCodeBlock';
import { PracticalResultPanel, type PracticalResultSummary } from './PracticalResultPanel';
import { QuestionHeaderCard } from './QuestionHeaderCard';

const LANGUAGE_LABELS: Record<PracticalCodeLanguage, string> = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
};

export interface CodePracticeProps {
  readonly question: PracticeCodeQuestion;
  readonly answer: string;
  readonly onAnswerChange: (code: string) => void;
  readonly language: PracticalCodeLanguage;
  readonly onLanguageChange: (language: PracticalCodeLanguage) => void;
  readonly onSubmit: () => void;
  /** Graded: the answer is locked and the model answer + score are shown. */
  readonly submitted: boolean;
  /** A submit is in flight. */
  readonly pending?: boolean;
  readonly result?: PracticalResultSummary;
  /** "Check answers: at the end" — keep the model answer and score hidden after submitting. */
  readonly feedbackHidden?: boolean;
  readonly questionNumber?: number;
  readonly topicName?: string;
  readonly maxPoints?: number;
  readonly flagged?: boolean;
  readonly onToggleFlag?: () => void;
  readonly onReportQuestion?: OnReportQuestion;
  /** Results review: hides the Flag button. */
  readonly readOnly?: boolean;
}

/**
 * @description Zen/targeted practice template for a code item: a language picker and a monospace
 * editor (with the characters left against the 10,000 cap) before submitting; after, the score, AI
 * feedback and the model source beside the student's own. Code is not run here — the Tools
 * Compiler stays available for trial runs. The model answer is empty until grading.
 */
export function CodePractice({
  question,
  answer,
  onAnswerChange,
  language,
  onLanguageChange,
  onSubmit,
  submitted,
  pending = false,
  result,
  feedbackHidden = false,
  questionNumber,
  topicName = '',
  maxPoints = 0,
  flagged = false,
  onToggleFlag,
  onReportQuestion,
  readOnly = false,
}: CodePracticeProps): React.JSX.Element {
  const charsLeft = CODE_ANSWER_MAX_CHARS - answer.length;
  const overLimit = charsLeft < 0;
  const blank = answer.trim().length === 0;
  const blocked = pending || blank || overLimit;
  const kindLabel = PRACTICAL_KIND_LABELS[question.practicalKind];

  return (
    <div>
      {questionNumber !== undefined ? (
        <QuestionHeaderCard
          topicLabel={topicName}
          questionNumber={questionNumber}
          typeAndPointsLabel={`${kindLabel}${maxPoints > 0 ? ` · ${maxPoints} pts` : ''}`}
          flagged={flagged}
          onToggleFlag={onToggleFlag ?? (() => undefined)}
          readOnly={readOnly}
        />
      ) : null}

      <MarkdownText
        questionText
        text={question.prompt}
        className="mt-4 text-base text-pb-ink sm:text-[17px] [&_p]:whitespace-pre-line"
      />
      {question.context ? <ExampleCodeBlock context={question.context} className="mt-8" /> : null}

      {submitted ? (
        <div className={`mt-6 grid gap-4 ${feedbackHidden ? '' : 'md:grid-cols-2'}`}>
          <section aria-label="Your code" className="flex min-w-0 flex-col gap-2">
            <h3 className="text-xs font-semibold text-pb-ink">
              Your code · {LANGUAGE_LABELS[language]}
            </h3>
            <pre className="max-h-[420px] overflow-auto rounded-xl border border-pb-border-strong bg-pb-surface-2 p-3 font-mono text-xs leading-relaxed text-pb-ink">
              {answer || '(no code)'}
            </pre>
          </section>
          {feedbackHidden ? null : (
            <section aria-label="Model code" className="flex min-w-0 flex-col gap-2">
              <h3 className="text-xs font-semibold text-pb-ink">Model code</h3>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-pb-green-200 bg-pb-surface-2 p-3 font-mono text-xs leading-relaxed text-pb-ink">
                {question.modelAnswer || '(no model code available)'}
              </pre>
            </section>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-pb-border-strong bg-pb-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={`code-${question.id}`} className="text-xs font-semibold text-pb-ink">
              Your code
            </label>
            <label className="flex items-center gap-2 text-[11px] text-pb-muted">
              Language
              <select
                value={language}
                onChange={(event) => onLanguageChange(event.target.value as PracticalCodeLanguage)}
                className="rounded-lg border border-pb-border bg-pb-surface px-2 py-1 text-xs text-pb-ink"
              >
                {PRACTICAL_CODE_LANGUAGES.map((id) => (
                  <option key={id} value={id}>
                    {LANGUAGE_LABELS[id]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <textarea
            id={`code-${question.id}`}
            value={answer}
            onChange={(event) => onAnswerChange(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="Write your code here..."
            rows={14}
            className="w-full resize-y rounded-xl border border-pb-border bg-pb-surface px-4 py-3 font-mono text-[13px] leading-relaxed text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
          />
          <div className="flex items-center justify-between gap-3">
            <span
              className={`text-[11px] ${overLimit ? 'font-semibold text-pb-red-700' : 'text-pb-faint'}`}
              role={overLimit ? 'alert' : undefined}
            >
              {overLimit
                ? `${-charsLeft} characters over the ${CODE_ANSWER_MAX_CHARS.toLocaleString('en-US')} limit`
                : `${charsLeft.toLocaleString('en-US')} characters left`}
            </span>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-pb-muted">
                Submitting costs your free AI usage.
              </span>
              <button
                type="button"
                disabled={blocked}
                onClick={onSubmit}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors duration-150 active:scale-95 ${
                  blocked
                    ? 'cursor-not-allowed bg-pb-disabled text-pb-faint'
                    : 'bg-pb-action text-pb-surface hover:bg-pb-action-hover'
                }`}
              >
                {pending ? 'Checking…' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {submitted && feedbackHidden ? (
        <p className="mt-4 text-sm text-pb-muted">
          Answer submitted. Your score and feedback appear on the Results page.
        </p>
      ) : null}
      {submitted && !feedbackHidden ? (
        <div className="mt-4 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface p-5">
          <PracticalResultPanel result={result} explanation={question.explanation} />
          {onReportQuestion ? (
            <ReportQuestionLink key={question.id} onReport={onReportQuestion} className="mt-4" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
