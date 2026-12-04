'use client';

import type { CreateContentBankItemInput, PracticeItemContext } from '@topsprep/types';
import { PB_INPUT, PB_LABEL, PB_TEXTAREA, PbSelect } from '@topsprep/ui';

export interface PreviewEditCardProps {
  value: CreateContentBankItemInput;
  onChange: (next: CreateContentBankItemInput) => void;
}

/** Most options a multiple-choice question may have (the exam numbers them ① to ⑥). */
const MAX_OPTIONS = 6;
const MIN_OPTIONS = 2;

const CONTEXT_KIND_OPTIONS = [
  { value: 'none', label: 'No context' },
  { value: 'text', label: 'Text or code' },
  { value: 'image', label: 'Image' },
];

function Labelled({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1">
      <span className={PB_LABEL}>{label}</span>
      {children}
      {hint ? <span className="pl-3.5 text-xs text-pb-muted">{hint}</span> : null}
    </label>
  );
}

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
 * @description Edit mode of the Preview page: the question's text, context, answers and
 * explanation as text boxes, in the order the Mock Exam shows them. Sits where the exam card sat.
 * Sub-questions stay in the stored form (`///SUBQUESTIONS`, `///(1)`, and "Question 1:" in the
 * model answer) so nothing about them is hidden or rewritten.
 */
export function PreviewEditCard({ value, onChange }: PreviewEditCardProps): React.JSX.Element {
  const contextKind = value.context?.type ?? 'none';

  const setContextKind = (kind: string): void => {
    const next: PracticeItemContext | null =
      kind === 'text'
        ? { type: 'text', markdown: value.context?.type === 'text' ? value.context.markdown : '' }
        : kind === 'image'
          ? { type: 'image', imageUrl: '', altText: '' }
          : null;
    onChange({ ...value, context: next });
  };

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
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto rounded-2xl border border-pb-border bg-pb-surface p-5">
      <Labelled label="Context" hint="Refer to it in the question as [Context].">
        <PbSelect
          aria-label="Context"
          size={38}
          value={contextKind}
          onChange={setContextKind}
          options={CONTEXT_KIND_OPTIONS}
        />
      </Labelled>
      {value.context?.type === 'text' ? (
        <textarea
          aria-label="Context text"
          rows={6}
          value={value.context.markdown}
          onChange={(event) =>
            onChange({ ...value, context: { type: 'text', markdown: event.target.value } })
          }
          className={`${PB_TEXTAREA} font-mono`}
        />
      ) : null}
      {value.context?.type === 'image' ? (
        <div className="flex flex-col gap-2">
          <input
            aria-label="Image path or link"
            placeholder="/question-images/… or an https link"
            value={value.context.imageUrl}
            onChange={(event) =>
              onChange({
                ...value,
                context: { ...value.context!, imageUrl: event.target.value } as PracticeItemContext,
              })
            }
            className={PB_INPUT}
          />
          <input
            aria-label="Image description"
            placeholder="Describe the image (shown if it fails to load)"
            value={value.context.altText}
            onChange={(event) =>
              onChange({
                ...value,
                context: { ...value.context!, altText: event.target.value } as PracticeItemContext,
              })
            }
            className={PB_INPUT}
          />
        </div>
      ) : null}

      <Labelled
        label="Question"
        hint={
          modelAnswer !== null && !isPractical
            ? 'Sub-questions go after ///SUBQUESTIONS, each starting with ///(1), ///(2)…'
            : undefined
        }
      >
        <textarea
          rows={6}
          value={value.question}
          onChange={(event) => onChange({ ...value, question: event.target.value })}
          className={PB_TEXTAREA}
        />
      </Labelled>

      {value.type === 'multiple-choice' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className={PB_LABEL}>Options (pick the correct one)</legend>
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct-option"
                aria-label={`Option ${index + 1} is correct`}
                checked={option !== '' && option === value.correctAnswer}
                disabled={option.trim() === ''}
                onChange={() => onChange({ ...value, correctAnswer: option })}
              />
              <input
                aria-label={`Option ${index + 1}`}
                value={option}
                onChange={(event) => setOption(index, event.target.value)}
                className={PB_INPUT}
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
          <button
            type="button"
            onClick={() => onChange({ ...value, options: [...options, ''] })}
            disabled={options.length >= MAX_OPTIONS}
            className="self-start pl-3.5 text-xs font-semibold text-pb-ink underline disabled:opacity-40"
          >
            Add an option
          </button>
        </fieldset>
      ) : null}

      {value.type === 'short-answer' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className={PB_LABEL}>Accepted answers (one per blank)</legend>
          {answers.map((answer, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                aria-label={`Answer ${index + 1}`}
                value={answer}
                onChange={(event) =>
                  setAnswers(answers.map((item, i) => (i === index ? event.target.value : item)))
                }
                className={PB_INPUT}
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
            className="self-start pl-3.5 text-xs font-semibold text-pb-ink underline"
          >
            Add an answer
          </button>
        </fieldset>
      ) : null}

      {modelAnswer !== null ? (
        <Labelled
          label="Model answer"
          hint={
            isPractical
              ? 'The model diagram or code is changed in the Review queue.'
              : 'For sub-questions, write "Question 1: …" then "Question 2: …".'
          }
        >
          <textarea
            rows={6}
            value={modelAnswer}
            onChange={(event) => onChange(withModelAnswer(value, event.target.value))}
            className={PB_TEXTAREA}
          />
        </Labelled>
      ) : null}

      <Labelled label="Explanation (shown to students after answering)">
        <textarea
          rows={4}
          value={value.aiExplanationText}
          onChange={(event) => onChange({ ...value, aiExplanationText: event.target.value })}
          className={PB_TEXTAREA}
        />
      </Labelled>
    </div>
  );
}
