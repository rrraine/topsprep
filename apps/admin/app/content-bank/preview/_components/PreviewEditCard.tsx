'use client';

import type { CreateContentBankItemInput } from '@topsprep/types';
import { PB_LABEL } from '@topsprep/ui';
import { QUESTION_TYPE_LABEL } from '../../../constants/content-bank.constant';

export interface PreviewEditCardProps {
  value: CreateContentBankItemInput;
  /** 1-based position in the list, shown in the number tile like a paper position. */
  number: number;
  onChange: (next: CreateContentBankItemInput) => void;
}

/** Most options a multiple-choice question may have (the exam numbers them ① to ⑥). */
const MAX_OPTIONS = 6;
const MIN_OPTIONS = 2;
const OPTION_MARKS = ['①', '②', '③', '④', '⑤', '⑥'];

/** Text boxes that sit inside the exam's cards, so they read as the card's own text. */
const BARE_TEXTAREA =
  'w-full resize-y rounded-[14px] border border-dashed border-pb-border bg-pb-surface px-3 py-2 leading-[1.55] text-pb-ink outline-none transition-colors placeholder:text-pb-faint focus:border-pb-ink';

/** The model answer a type stores, and how to write a new one back. */
function modelAnswerOf(value: CreateContentBankItemInput): string | null {
  if (value.type === 'description') return value.description?.modelAnswerText ?? '';
  if (value.type === 'critical-thinking') return value.criticalThinking?.modelAnswerText ?? '';
  return null;
}

function withModelAnswer(
  value: CreateContentBankItemInput,
  text: string,
): CreateContentBankItemInput {
  return value.type === 'description'
    ? { ...value, description: { ...value.description, modelAnswerText: text } }
    : { ...value, criticalThinking: { ...value.criticalThinking, modelAnswerText: text } };
}

/**
 * @description Edit mode of the Preview page: the Mock Exam's question screen (number tile, question
 * card, "•••" divider, answer card) with each piece of text a box you type into. The context sits in
 * the Settings column. Sub-questions stay in the stored form (`///SUBQUESTIONS`, `///(1)`, and
 * "Question 1:" in the model answer) so nothing about them is hidden or rewritten.
 */
export function PreviewEditCard({
  value,
  number,
  onChange,
}: PreviewEditCardProps): React.JSX.Element {
  const options = value.options ?? [];
  const setOption = (index: number, text: string): void => {
    const wasCorrect = value.correctAnswer !== undefined && value.correctAnswer === options[index];
    onChange({
      ...value,
      options: options.map((option, i) => (i === index ? text : option)),
      ...(wasCorrect ? { correctAnswer: text } : {}),
    });
  };
  const removeOption = (index: number): void => {
    const removed = options[index];
    onChange({
      ...value,
      options: options.filter((_, i) => i !== index),
      ...(removed === value.correctAnswer ? { correctAnswer: '' } : {}),
    });
  };

  const answers = value.shortAnswer?.answers ?? [];
  const setAnswers = (next: string[]): void =>
    onChange({ ...value, shortAnswer: { answers: next } });

  const modelAnswer = modelAnswerOf(value);
  const isPractical = Boolean(value.practicalKind);

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-pb-border bg-pb-bg p-4">
      <section className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-6 rounded-[20px] border border-pb-border bg-pb-surface px-6 pt-[22px] pb-6">
        <div className="flex flex-col items-center gap-2.5">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-pb-border text-[22px] font-bold text-pb-ink">
            {number}
          </div>
          <div className="text-center text-[11px] leading-[1.4] text-pb-muted">
            {QUESTION_TYPE_LABEL[value.type]}
          </div>
        </div>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="sr-only">Question</span>
          <textarea
            aria-label="Question"
            rows={6}
            value={value.question}
            onChange={(event) => onChange({ ...value, question: event.target.value })}
            placeholder="Write the question…"
            className={`${BARE_TEXTAREA} text-[16px]`}
          />
          {modelAnswer !== null && !isPractical ? (
            <span className="pl-1 text-xs text-pb-muted">
              Sub-questions go after ///SUBQUESTIONS, each starting with ///(1), ///(2)…
            </span>
          ) : null}
          {value.context ? (
            <span className="pl-1 text-xs text-pb-muted">
              This question has a context. Edit it in Settings on the right.
            </span>
          ) : null}
        </label>
      </section>

      <div className="flex items-center gap-2.5 text-pb-disabled" aria-hidden="true">
        <div className="h-px flex-1 bg-pb-border" />
        <span className="text-[14px] leading-none tracking-[2px]">•••</span>
        <div className="h-px flex-1 bg-pb-border" />
      </div>

      <section className="flex flex-col gap-2.5 rounded-[20px] border border-pb-border bg-pb-surface px-6 py-5">
        {value.type === 'multiple-choice' ? (
          <fieldset className="flex flex-col gap-2.5">
            <legend className="sr-only">Options (pick the correct one)</legend>
            {options.map((option, index) => (
              <div
                key={index}
                className="flex min-h-12 items-center gap-3 rounded-[14px] border border-pb-border bg-pb-surface px-4 py-2"
              >
                <input
                  type="radio"
                  name="correct-option"
                  aria-label={`Option ${index + 1} is correct`}
                  title="Mark as the correct option"
                  checked={option !== '' && option === value.correctAnswer}
                  disabled={option.trim() === ''}
                  onChange={() => onChange({ ...value, correctAnswer: option })}
                  className="size-[18px] shrink-0 accent-pb-green-700"
                />
                <span className="font-bold text-pb-muted">{OPTION_MARKS[index] ?? index + 1}</span>
                <input
                  aria-label={`Option ${index + 1}`}
                  value={option}
                  onChange={(event) => setOption(index, event.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-[14px] font-medium text-pb-ink outline-none placeholder:text-pb-faint"
                  placeholder="Option text"
                />
                <button
                  type="button"
                  onClick={() => removeOption(index)}
                  disabled={options.length <= MIN_OPTIONS}
                  aria-label={`Remove option ${index + 1}`}
                  className="px-2 text-xs text-pb-muted hover:text-pb-red-600 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            ))}
            <p className="pl-1 text-xs text-pb-muted">
              Tick the round dot beside the correct option.
            </p>
            <button
              type="button"
              onClick={() => onChange({ ...value, options: [...options, ''] })}
              disabled={options.length >= MAX_OPTIONS}
              className="self-start pl-1 text-xs font-semibold text-pb-ink underline disabled:opacity-40"
            >
              Add an option
            </button>
          </fieldset>
        ) : null}

        {value.type === 'short-answer' ? (
          <fieldset className="flex flex-col gap-2.5">
            <legend className={PB_LABEL}>Accepted answers (one per blank)</legend>
            {answers.map((answer, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  aria-label={`Answer ${index + 1}`}
                  value={answer}
                  onChange={(event) =>
                    setAnswers(answers.map((item, i) => (i === index ? event.target.value : item)))
                  }
                  className={`${BARE_TEXTAREA} text-[14px]`}
                />
                <button
                  type="button"
                  onClick={() => setAnswers(answers.filter((_, i) => i !== index))}
                  disabled={answers.length <= 1}
                  aria-label={`Remove answer ${index + 1}`}
                  className="px-2 text-xs text-pb-muted hover:text-pb-red-600 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setAnswers([...answers, ''])}
              className="self-start pl-1 text-xs font-semibold text-pb-ink underline"
            >
              Add an answer
            </button>
          </fieldset>
        ) : null}

        {modelAnswer !== null ? (
          <label className="flex flex-col gap-1.5">
            <span className={PB_LABEL}>Model answer</span>
            <textarea
              rows={6}
              value={modelAnswer}
              onChange={(event) => onChange(withModelAnswer(value, event.target.value))}
              className={`${BARE_TEXTAREA} text-[14px]`}
            />
            <span className="pl-1 text-xs text-pb-muted">
              {isPractical
                ? 'The model diagram or code is changed in the Review queue.'
                : 'For sub-questions, write "Question 1: …" then "Question 2: …".'}
            </span>
          </label>
        ) : null}
      </section>

      <section className="rounded-[20px] border border-pb-border bg-pb-surface px-6 py-4">
        <label className="flex flex-col gap-1.5">
          <span className={PB_LABEL}>Explanation (shown to students after answering)</span>
          <textarea
            rows={4}
            value={value.aiExplanationText}
            onChange={(event) => onChange({ ...value, aiExplanationText: event.target.value })}
            className={`${BARE_TEXTAREA} text-[14px]`}
          />
        </label>
      </section>
    </div>
  );
}
