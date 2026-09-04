'use client';

import type {
  ContentBankDifficulty,
  ContentBankItemType,
  ContentBankRubricCriterion,
  ContentBankStatus,
  CreateContentBankItemInput,
} from '@topsprep/types';
import { useEffect, useState } from 'react';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';
import { createBlankCriterion, RubricEditor } from './RubricEditor';

const TYPE_OPTIONS: { value: ContentBankItemType; label: string }[] = [
  { value: 'multiple-choice', label: 'Multiple Choice' },
  { value: 'coding', label: 'Coding' },
  { value: 'short-answer', label: 'Short Answer' },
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

const USES_RUBRIC: Record<ContentBankItemType, boolean> = {
  'multiple-choice': false,
  coding: true,
  'short-answer': true,
  diagramming: true,
};

interface FormState {
  question: string;
  topic: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  optionsText: string;
  correctAnswer: string;
  explanation: string;
  maxPoints: number;
  modelAnswer: string;
  gradingLevel: 'lenient' | 'standard' | 'strict';
  rubricMaxPoints: number;
  criteria: ContentBankRubricCriterion[];
}

function buildDefaultFormState(
  topics: string[],
  initialValues?: CreateContentBankItemInput,
): FormState {
  return {
    question: initialValues?.question ?? '',
    topic: initialValues?.topic ?? topics[0] ?? '',
    type: initialValues?.type ?? 'multiple-choice',
    difficulty: initialValues?.difficulty ?? 'medium',
    status: initialValues?.status ?? 'draft',
    optionsText: initialValues?.options?.join('\n') ?? '',
    correctAnswer: initialValues?.correctAnswer ?? '',
    explanation: initialValues?.explanation ?? '',
    maxPoints: initialValues?.maxPoints ?? 10,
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
      options: form.optionsText
        .split('\n')
        .map((option) => option.trim())
        .filter((option) => option.length > 0),
      correctAnswer: form.correctAnswer.trim(),
      maxPoints: form.maxPoints,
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

function FieldSelect<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: { value: Value; label: string }[];
  onChange: (value: Value) => void;
}): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-[#4a5565]">{label}</span>
      <div className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value as Value)}
          className="h-[35px] w-full appearance-none rounded-lg border border-[#e5e7eb] bg-white pr-8 pl-3 text-sm text-[#111827] focus:outline-none"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-3 -translate-y-1/2 text-[#6a7282]" />
      </div>
    </label>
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
 * Multiple Choice gets Options + Correct Answer + auto-scoring; Coding, Short Answer, and
 * Diagramming share a Model Answer + Explanation + self-assessment Rubric body, since none of
 * them are auto-graded. Submission itself (success/failure) is the caller's responsibility —
 * this component only collects and validates the form.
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

  const usesRubric = USES_RUBRIC[form.type];
  const isValid = form.question.trim().length > 0 && form.topic.trim().length > 0;

  function updateForm<Key extends keyof FormState>(key: Key, value: FormState[Key]): void {
    setForm((prev) => ({ ...prev, [key]: value }));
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
        usesRubric ? 'max-w-[1024px]' : 'max-w-[672px]'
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
            <FieldTextarea
              label="Options (one per line)"
              value={form.optionsText}
              onChange={(value) => updateForm('optionsText', value)}
              placeholder={'Option A\nOption B\nOption C\nOption D'}
              rows={4}
            />
            <FieldTextarea
              label="Correct Answer"
              value={form.correctAnswer}
              onChange={(value) => updateForm('correctAnswer', value)}
            />
            <FieldTextarea
              label="Explanation"
              value={form.explanation}
              onChange={(value) => updateForm('explanation', value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f3f4f6] pt-5">
              <div>
                <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
                <p className="pt-0.5 text-xs text-[#99a1af]">
                  Correct answer earns full points automatically.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#6a7282]">Max pts</span>
                <input
                  type="number"
                  min={0}
                  value={form.maxPoints}
                  onChange={(event) => updateForm('maxPoints', Number(event.target.value) || 0)}
                  className="h-[29px] w-14 rounded-lg border border-[#e5e7eb] px-2 text-center text-sm text-[#111827] focus:outline-none"
                />
              </div>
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
