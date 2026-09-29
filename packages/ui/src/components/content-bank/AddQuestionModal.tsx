'use client';

import type {
  CodeTestCase,
  ContentBankDifficulty,
  ContentBankItemType,
  ContentBankRubricCriterion,
  ContentBankStatus,
  CreateContentBankItemInput,
  IdentificationContentData,
  LeniencyLevel,
  PracticeMcqOption,
  ShortAnswerSubtype,
  WrittenContentData,
} from '@topsprep/types';
import {
  CODING_TEST_CASE_COUNT,
  MAX_CODING_TOTAL_SCORE,
  MIN_CODING_TOTAL_SCORE,
} from '@topsprep/types';
import { useEffect, useState } from 'react';
import { FieldSelect } from '../FieldSelect';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';
import { MAX_OPTIONS, MIN_OPTIONS, optionLetterAt } from './mcq-options.constant';
import { createBlankCriterion, RubricEditor } from './RubricEditor';
import {
  createBlankIdentification,
  createBlankWritten,
  IdentificationEditor,
  isIdentificationValid,
  isWrittenValid,
  WrittenEditor,
} from './ShortAnswerEditor';
import { TestCasesUpload } from './TestCasesUpload';

function createBlankOption(index: number): PracticeMcqOption {
  return { id: optionLetterAt(index), text: '' };
}

const TYPE_OPTIONS: { value: ContentBankItemType; label: string }[] = [
  { value: 'multiple-choice', label: 'Multiple Choice' },
  { value: 'short-answer', label: 'Short Answer' },
  { value: 'description', label: 'Description' },
  { value: 'coding', label: 'Coding' },
  { value: 'diagramming', label: 'Diagramming' },
];

const DIFFICULTY_OPTIONS: { value: ContentBankDifficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const STATUS_OPTIONS: { value: ContentBankStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'under-review', label: 'Under Review' },
  { value: 'published', label: 'Published' },
];

const SHORT_ANSWER_TYPE_OPTIONS: { value: ShortAnswerSubtype; label: string }[] = [
  { value: 'IDENTIFICATION', label: 'Identification' },
  { value: 'WRITTEN', label: 'Short Written Response' },
];

const LENIENCY_OPTIONS: { value: LeniencyLevel; label: string }[] = [
  { value: 'lenient', label: 'Lenient' },
  { value: 'standard', label: 'Standard' },
  { value: 'strict', label: 'Strict' },
];

// Panel widens for anything besides Multiple Choice's/Description's compact forms — Short
// Answer's Written form (concepts/reasons/misconceptions) needs the room at least as much as the
// Rubric table does.
const WIDE_TYPES: Record<ContentBankItemType, boolean> = {
  'multiple-choice': false,
  'short-answer': true,
  description: false,
  coding: true,
  diagramming: true,
};

interface FormState {
  question: string;
  topic: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  options: PracticeMcqOption[];
  correctOptionId: string;
  explanation: string;
  shortAnswerSubtype: ShortAnswerSubtype;
  identification: IdentificationContentData;
  written: WrittenContentData;
  scenario: string;
  leniencyLevel: LeniencyLevel;
  testCases: CodeTestCase[];
  totalScore: number;
  modelAnswer: string;
  gradingLevel: 'lenient' | 'standard' | 'strict';
  rubricMaxPoints: number;
  criteria: ContentBankRubricCriterion[];
}

function buildDefaultFormState(
  topics: string[],
  initialValues?: CreateContentBankItemInput,
): FormState {
  const shortAnswer = initialValues?.shortAnswer;
  return {
    question: initialValues?.question ?? '',
    topic: initialValues?.topic ?? topics[0] ?? '',
    type: initialValues?.type ?? 'multiple-choice',
    difficulty: initialValues?.difficulty ?? 'medium',
    status: initialValues?.status ?? 'draft',
    options: initialValues?.options ?? [createBlankOption(0), createBlankOption(1)],
    correctOptionId: initialValues?.correctAnswer ?? '',
    explanation: initialValues?.explanation ?? '',
    shortAnswerSubtype: shortAnswer?.subtype ?? 'IDENTIFICATION',
    identification:
      shortAnswer?.subtype === 'IDENTIFICATION' ? shortAnswer : createBlankIdentification(),
    written: shortAnswer?.subtype === 'WRITTEN' ? shortAnswer : createBlankWritten(),
    scenario: initialValues?.description?.scenario ?? initialValues?.coding?.scenario ?? '',
    leniencyLevel: initialValues?.description?.leniencyLevel ?? 'standard',
    testCases: initialValues?.coding?.testCases ?? [],
    totalScore: initialValues?.coding?.totalScore ?? MIN_CODING_TOTAL_SCORE,
    modelAnswer: initialValues?.modelAnswer ?? '',
    gradingLevel: initialValues?.rubric?.gradingLevel ?? 'standard',
    rubricMaxPoints: initialValues?.rubric?.maxPoints ?? 10,
    criteria: initialValues?.rubric?.criteria ?? [createBlankCriterion(), createBlankCriterion()],
  };
}

function toCreateInput(form: FormState): CreateContentBankItemInput {
  const base: CreateContentBankItemInput = {
    question: form.question.trim(),
    topic: form.topic,
    type: form.type,
    difficulty: form.difficulty,
    status: form.status,
    explanation: form.explanation.trim(),
  };

  if (form.type === 'multiple-choice') {
    return {
      ...base,
      options: form.options
        .filter((option) => option.text.trim().length > 0)
        .map((option) => ({ ...option, text: option.text.trim() })),
      correctAnswer: form.correctOptionId,
    };
  }

  if (form.type === 'short-answer') {
    return {
      ...base,
      shortAnswer:
        form.shortAnswerSubtype === 'IDENTIFICATION' ? form.identification : form.written,
    };
  }

  if (form.type === 'description') {
    return {
      ...base,
      description: {
        scenario: form.scenario.trim().length > 0 ? form.scenario.trim() : null,
        leniencyLevel: form.leniencyLevel,
      },
    };
  }

  if (form.type === 'coding') {
    return {
      ...base,
      coding: {
        scenario: form.scenario.trim().length > 0 ? form.scenario.trim() : null,
        testCases: form.testCases,
        totalScore: form.totalScore,
      },
    };
  }

  return {
    ...base,
    modelAnswer: form.modelAnswer.trim(),
    rubric: {
      gradingLevel: form.gradingLevel,
      maxPoints: form.rubricMaxPoints,
      criteria: form.criteria,
    },
  };
}

/** An MCQ form is valid once it has at least `MIN_OPTIONS` non-empty options and the selected
 *  correct answer is one of them — matches the binary, no-partial-credit grading pipeline, which
 *  needs exactly one unambiguous correct option id to compare against. */
function isMcqSectionValid(form: FormState): boolean {
  if (form.type !== 'multiple-choice') return true;
  const filledOptions = form.options.filter((option) => option.text.trim().length > 0);
  return (
    filledOptions.length >= MIN_OPTIONS &&
    filledOptions.some((option) => option.id === form.correctOptionId)
  );
}

function isShortAnswerSectionValid(form: FormState): boolean {
  if (form.type !== 'short-answer') return true;
  return form.shortAnswerSubtype === 'IDENTIFICATION'
    ? isIdentificationValid(form.identification)
    : isWrittenValid(form.written);
}

/** Description's `explanation` doubles as the AI grading pipeline's model answer — unlike other
 *  types, where it's supplementary feedback, an empty one would leave nothing to grade against. */
function isDescriptionSectionValid(form: FormState): boolean {
  if (form.type !== 'description') return true;
  return form.explanation.trim().length > 0;
}

/** A Coding form needs its full, checker-validated set of test cases (the upload either succeeds
 *  with exactly that many or leaves `testCases` empty — see `TestCasesUpload`) and a total score
 *  within the admin-settable 40–100 range. */
function isCodingSectionValid(form: FormState): boolean {
  if (form.type !== 'coding') return true;
  return (
    form.testCases.length === CODING_TEST_CASE_COUNT &&
    form.totalScore >= MIN_CODING_TOTAL_SCORE &&
    form.totalScore <= MAX_CODING_TOTAL_SCORE
  );
}

function FieldTextarea({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}): React.JSX.Element {
  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="text-xs font-semibold text-[#4a5565]">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full resize-none rounded-lg border border-[#e5e7eb] px-3 py-2 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
      />
    </label>
  );
}

/**
 * @description Up-to-6-option editor for a multiple-choice item's `contentData.options`. Each row
 * is a radio (marks the correct option) plus its text; ids are positional letters, so adding or
 * removing a row is the only thing allowed to change them (never a manual re-letter).
 */
function McqOptionsEditor({
  options,
  correctOptionId,
  onOptionTextChange,
  onCorrectOptionChange,
  onAddOption,
  onRemoveOption,
}: {
  options: PracticeMcqOption[];
  correctOptionId: string;
  onOptionTextChange: (id: string, text: string) => void;
  onCorrectOptionChange: (id: string) => void;
  onAddOption: () => void;
  onRemoveOption: (id: string) => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#4a5565]">Options</span>
        <span className="text-[10px] text-[#99a1af]">Select the radio for the correct answer</span>
      </div>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <div key={option.id} className="flex items-center gap-2">
            <input
              type="radio"
              name="correct-option"
              aria-label={`Mark option ${option.id} as correct`}
              checked={option.id === correctOptionId}
              onChange={() => onCorrectOptionChange(option.id)}
              className="size-4 shrink-0 accent-[#f5b731]"
            />
            <span className="w-5 shrink-0 text-center text-xs font-semibold text-[#99a1af]">
              {option.id}
            </span>
            <input
              type="text"
              value={option.text}
              onChange={(event) => onOptionTextChange(option.id, event.target.value)}
              placeholder={`Option ${option.id}`}
              className="h-[35px] flex-1 rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onRemoveOption(option.id)}
              disabled={options.length <= MIN_OPTIONS}
              aria-label={`Remove option ${option.id}`}
              className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onAddOption}
        disabled={options.length >= MAX_OPTIONS}
        className="flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-xs font-semibold text-[#4a5565] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <PlusIcon className="size-3" />
        Add option
      </button>
    </div>
  );
}

export interface AddQuestionModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreateContentBankItemInput) => Promise<void>;
  topics: string[];
  /** Pre-fills the form — used to restore a failed attempt when the admin retries. */
  initialValues?: CreateContentBankItemInput;
}

/**
 * @description The Content Bank item editor modal. One Type dropdown drives which body renders:
 * Multiple Choice gets Options + Correct Answer (binary auto-scoring); Short Answer gets its own
 * Identification/Written sub-type picker and dedicated form (deterministic alias/concept
 * matching); Description gets a Scenario + Leniency Level picker (AI-graded against Explanation
 * as the model answer); Coding gets a Scenario + Judge0 test-case JSON upload + admin-set Total
 * Score (40-100), graded 40% Judge0 correctness / 60% AI quality review; Diagramming keeps the
 * original Model Answer + Explanation + self-assessment Rubric body. Every AI/Judge0 grading
 * pipeline described above is authoring-only for now — none of them are wired up yet. Submission
 * itself (success/failure) is the caller's responsibility — this component only collects and
 * validates the form.
 * @param props - Open state, close/submit handlers, the topic list, and optional pre-fill values.
 */
export function AddQuestionModal({
  open,
  onClose,
  onSubmit,
  topics,
  initialValues,
}: AddQuestionModalProps): React.JSX.Element {
  const [form, setForm] = useState<FormState>(() => buildDefaultFormState(topics, initialValues));
  const [submitting, setSubmitting] = useState(false);

  // Only reset when the modal transitions open — not on every keystroke re-render, so `topics`
  // and `initialValues` are deliberately left out of the dependency list.
  useEffect(() => {
    if (open) {
      setForm(buildDefaultFormState(topics, initialValues));
      setSubmitting(false);
    }
  }, [open]);

  const isValid =
    form.question.trim().length > 0 &&
    form.topic.trim().length > 0 &&
    isMcqSectionValid(form) &&
    isShortAnswerSectionValid(form) &&
    isDescriptionSectionValid(form) &&
    isCodingSectionValid(form);

  function updateForm<Key extends keyof FormState>(key: Key, value: FormState[Key]): void {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateOptionText(id: string, text: string): void {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((option) => (option.id === id ? { ...option, text } : option)),
    }));
  }

  function addOption(): void {
    setForm((prev) =>
      prev.options.length >= MAX_OPTIONS
        ? prev
        : { ...prev, options: [...prev.options, createBlankOption(prev.options.length)] },
    );
  }

  // Ids are positional letters (A, B, C, …), so removing one shifts every later option's id —
  // `correctOptionId` has to follow the surviving option's *identity* through that reindex, not
  // just keep its old letter (which may now point at a different option, or none at all).
  function removeOption(id: string): void {
    setForm((prev) => {
      if (prev.options.length <= MIN_OPTIONS) return prev;
      const correctIndex = prev.options.findIndex((option) => option.id === prev.correctOptionId);
      const removedIndex = prev.options.findIndex((option) => option.id === id);
      const reindexed = prev.options
        .filter((option) => option.id !== id)
        .map((option, index) => ({ ...option, id: optionLetterAt(index) }));

      let correctOptionId = prev.correctOptionId;
      if (removedIndex === correctIndex) {
        correctOptionId = '';
      } else if (correctIndex > removedIndex) {
        correctOptionId = optionLetterAt(correctIndex - 1);
      }

      return { ...prev, options: reindexed, correctOptionId };
    });
  }

  async function handleSubmit(): Promise<void> {
    if (!isValid || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(toCreateInput(form));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      panelClassName={`flex max-h-[85vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${
        WIDE_TYPES[form.type] ? 'max-w-[1024px]' : 'max-w-[672px]'
      }`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-[#f3f4f6] px-6 py-4">
        <p className="font-heading text-sm font-semibold text-[#101828]">Add Question</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex size-6 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
        <FieldTextarea
          label="Question"
          value={form.question}
          onChange={(value) => updateForm('question', value)}
          placeholder="Type the question prompt…"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldSelect
            label="Topic"
            value={form.topic}
            options={topics.map((topic) => ({ value: topic, label: topic }))}
            onChange={(value) => updateForm('topic', value)}
          />
          <FieldSelect
            label="Type"
            value={form.type}
            options={TYPE_OPTIONS}
            onChange={(value) => updateForm('type', value)}
          />
          <FieldSelect
            label="Difficulty"
            value={form.difficulty}
            options={DIFFICULTY_OPTIONS}
            onChange={(value) => updateForm('difficulty', value)}
          />
          <FieldSelect
            label="Status"
            value={form.status}
            options={STATUS_OPTIONS}
            onChange={(value) => updateForm('status', value)}
          />
        </div>

        {form.type === 'multiple-choice' ? (
          <>
            <McqOptionsEditor
              options={form.options}
              correctOptionId={form.correctOptionId}
              onOptionTextChange={updateOptionText}
              onCorrectOptionChange={(id) => updateForm('correctOptionId', id)}
              onAddOption={addOption}
              onRemoveOption={removeOption}
            />
            <FieldTextarea
              label="Explanation"
              value={form.explanation}
              onChange={(value) => updateForm('explanation', value)}
            />
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                Binary, all-or-nothing — an exact match on the correct option earns the full 5
                points, otherwise 0.
              </p>
            </div>
          </>
        ) : form.type === 'short-answer' ? (
          <>
            <FieldSelect
              label="Short Answer Type"
              value={form.shortAnswerSubtype}
              options={SHORT_ANSWER_TYPE_OPTIONS}
              onChange={(value) => updateForm('shortAnswerSubtype', value)}
            />
            {form.shortAnswerSubtype === 'IDENTIFICATION' ? (
              <IdentificationEditor
                value={form.identification}
                onChange={(identification) => updateForm('identification', identification)}
              />
            ) : (
              <WrittenEditor
                value={form.written}
                onChange={(written) => updateForm('written', written)}
              />
            )}
            <FieldTextarea
              label="Explanation"
              value={form.explanation}
              onChange={(value) => updateForm('explanation', value)}
            />
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                {form.shortAnswerSubtype === 'IDENTIFICATION'
                  ? 'Deterministic, no AI — (10 / requiredCount) × matched model answers.'
                  : 'Deterministic concept matching, escalating unclear cases — min(10, (10 / requiredCount) × matched concepts) minus misconception penalties.'}
              </p>
            </div>
          </>
        ) : form.type === 'description' ? (
          <>
            <FieldTextarea
              label="Scenario (optional context shown above the question)"
              value={form.scenario}
              onChange={(value) => updateForm('scenario', value)}
            />
            <FieldTextarea
              label="Explanation (used as the model answer for AI grading)"
              value={form.explanation}
              onChange={(value) => updateForm('explanation', value)}
            />
            <FieldSelect
              label="Leniency Level"
              value={form.leniencyLevel}
              options={LENIENCY_OPTIONS}
              onChange={(value) => updateForm('leniencyLevel', value)}
            />
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                Weight-based on the chosen leniency level, scored entirely by AI against the
                Explanation above — worth a fixed 30 points. The grading pipeline itself isn&apos;t
                wired up yet; this only saves the question for when it is.
              </p>
            </div>
          </>
        ) : form.type === 'coding' ? (
          <>
            <FieldTextarea
              label="Scenario (optional context shown above the question)"
              value={form.scenario}
              onChange={(value) => updateForm('scenario', value)}
            />
            <FieldTextarea
              label="Explanation"
              value={form.explanation}
              onChange={(value) => updateForm('explanation', value)}
            />
            <TestCasesUpload
              testCases={form.testCases}
              onChange={(testCases) => updateForm('testCases', testCases)}
            />
            <label className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#4a5565]">
                Total Score ({MIN_CODING_TOTAL_SCORE}–{MAX_CODING_TOTAL_SCORE})
              </span>
              <input
                type="number"
                min={MIN_CODING_TOTAL_SCORE}
                max={MAX_CODING_TOTAL_SCORE}
                value={form.totalScore}
                onChange={(event) =>
                  updateForm('totalScore', Number(event.target.value) || MIN_CODING_TOTAL_SCORE)
                }
                className="h-[29px] w-16 rounded-lg border border-[#e5e7eb] px-2 text-center text-sm text-[#111827] focus:outline-none"
              />
            </label>
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                40% correctness (Judge0 pass rate) + 60% quality (AI review) × Total Score. The
                Judge0/AI pipeline itself isn&apos;t wired up yet; this only saves the question and
                its test cases for when it is.
              </p>
            </div>
          </>
        ) : (
          <>
            <FieldTextarea
              label="Model Answer"
              value={form.modelAnswer}
              onChange={(value) => updateForm('modelAnswer', value)}
            />
            <FieldTextarea
              label="Explanation"
              value={form.explanation}
              onChange={(value) => updateForm('explanation', value)}
            />
            <RubricEditor
              gradingLevel={form.gradingLevel}
              maxPoints={form.rubricMaxPoints}
              criteria={form.criteria}
              onGradingLevelChange={(value) => updateForm('gradingLevel', value)}
              onMaxPointsChange={(value) => updateForm('rubricMaxPoints', value)}
              onCriteriaChange={(value) => updateForm('criteria', value)}
            />
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#f3f4f6] px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[#e5e7eb] px-4 py-2 text-sm text-[#4a5565] hover:bg-[#f9fafb]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!isValid || submitting}
          className="rounded-lg bg-[#f5b731] px-4 py-2 text-sm font-medium text-[#101828] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Adding…' : 'Add Question'}
        </button>
      </div>
    </Modal>
  );
}
