'use client';

import type {
  ContentBankItemType,
  ContentBankStatus,
  CreateContentBankItemInput,
  ShortAnswerContentData,
  SyllabusTaxonomyDomain,
  SyllabusTaxonomySection,
  SyllabusTaxonomySubsection,
  SyllabusTaxonomyTopic,
} from '@topsprep/types';
import { CRITICAL_THINKING_SCORE_TIERS } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { FieldSelect } from '../FieldSelect';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';
import { MAX_OPTIONS, MIN_OPTIONS, optionLetterAt } from './mcq-options.constant';
import {
  createBlankShortAnswer,
  isShortAnswerContentValid,
  ShortAnswerAnswersEditor,
} from './ShortAnswerEditor';

/**
 * @description Domain → Section → Subsection → Topic lookup helpers for the cascading selector
 * below — each one walks down from `taxonomy` using the ids picked at every level above it, so a
 * dropdown's options are always scoped to its parent's current selection.
 */
function sectionsFor(
  taxonomy: SyllabusTaxonomyDomain[],
  domainId: string,
): SyllabusTaxonomySection[] {
  return taxonomy.find((domain) => domain.id === domainId)?.sections ?? [];
}
function subsectionsFor(
  taxonomy: SyllabusTaxonomyDomain[],
  domainId: string,
  sectionId: string,
): SyllabusTaxonomySubsection[] {
  return (
    sectionsFor(taxonomy, domainId).find((section) => section.id === sectionId)?.subsections ?? []
  );
}
function topicsFor(
  taxonomy: SyllabusTaxonomyDomain[],
  domainId: string,
  sectionId: string,
  subsectionId: string,
): SyllabusTaxonomyTopic[] {
  return (
    subsectionsFor(taxonomy, domainId, sectionId).find(
      (subsection) => subsection.id === subsectionId,
    )?.topics ?? []
  );
}

interface TaxonomyLocation {
  domainId: string;
  sectionId: string;
  subsectionId: string;
  topicId: string;
}

/** @description Finds which Domain/Section/Subsection a given `topicId` (or, failing that, a
 *  topic name) lives under — used to restore the full cascade when pre-filling from
 *  `initialValues`, since the form only ever persists the leaf selection, not the path to it. */
function locateTopic(
  taxonomy: SyllabusTaxonomyDomain[],
  topicId: string | undefined,
  topicName: string | undefined,
): TaxonomyLocation | null {
  for (const domain of taxonomy) {
    for (const section of domain.sections) {
      for (const subsection of section.subsections) {
        const topic = subsection.topics.find(
          (candidate) => candidate.id === topicId || candidate.name === topicName,
        );
        if (topic) {
          return {
            domainId: domain.id,
            sectionId: section.id,
            subsectionId: subsection.id,
            topicId: topic.id,
          };
        }
      }
    }
  }
  return null;
}

/** @description The first available id at each level, following the taxonomy's own order — the
 *  cascade's default when nothing is pre-filled. */
function firstTaxonomyLocation(taxonomy: SyllabusTaxonomyDomain[]): TaxonomyLocation {
  const domain = taxonomy[0];
  const section = domain?.sections[0];
  const subsection = section?.subsections[0];
  const topic = subsection?.topics[0];
  return {
    domainId: domain?.id ?? '',
    sectionId: section?.id ?? '',
    subsectionId: subsection?.id ?? '',
    topicId: topic?.id ?? '',
  };
}

const TYPE_OPTIONS: { value: ContentBankItemType; label: string }[] = [
  { value: 'multiple-choice', label: 'MCQ' },
  { value: 'short-answer', label: 'Short Answer' },
  { value: 'description', label: 'Description' },
  { value: 'critical-thinking', label: 'Critical Thinking' },
];

const STATUS_OPTIONS: { value: ContentBankStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'under-review', label: 'Under Review' },
  { value: 'published', label: 'Published' },
];

const CRITICAL_THINKING_SCORE_OPTIONS: { value: string; label: string }[] =
  CRITICAL_THINKING_SCORE_TIERS.map((score) => ({ value: String(score), label: String(score) }));

interface FormState {
  question: string;
  domainId: string;
  sectionId: string;
  subsectionId: string;
  topicId: string;
  type: ContentBankItemType;
  status: ContentBankStatus;
  options: string[];
  /** Index into `options` of the currently-marked correct choice; `-1` when none picked yet. */
  correctOptionIndex: number;
  /** Shown to the student after answering — every item type has one. */
  aiExplanationText: string;
  /** Optional markdown shown above the question, e.g. a code snippet. */
  context: string;
  shortAnswer: ShortAnswerContentData;
  descriptionModelAnswerText: string;
  criticalThinkingModelAnswerText: string;
  criticalThinkingScore: number;
}

function buildDefaultFormState(
  taxonomy: SyllabusTaxonomyDomain[],
  initialValues: CreateContentBankItemInput | undefined,
  statusOptions: ContentBankStatus[],
): FormState {
  const location =
    locateTopic(taxonomy, initialValues?.topicId, initialValues?.topic) ??
    firstTaxonomyLocation(taxonomy);
  const options = initialValues?.options ?? ['', ''];
  const initialStatus = initialValues?.status ?? 'draft';
  return {
    question: initialValues?.question ?? '',
    domainId: location.domainId,
    sectionId: location.sectionId,
    subsectionId: location.subsectionId,
    topicId: location.topicId,
    type: initialValues?.type ?? 'multiple-choice',
    // A status this author can't pick (e.g. Published for an Admin reviewer) falls back to the
    // first one they can.
    status: statusOptions.includes(initialStatus) ? initialStatus : (statusOptions[0] ?? 'draft'),
    options,
    correctOptionIndex: initialValues?.correctAnswer
      ? options.indexOf(initialValues.correctAnswer)
      : -1,
    aiExplanationText: initialValues?.aiExplanationText ?? '',
    context:
      initialValues?.context && initialValues.context.type === 'text'
        ? initialValues.context.markdown
        : '',
    shortAnswer: initialValues?.shortAnswer ?? createBlankShortAnswer(),
    descriptionModelAnswerText: initialValues?.description?.modelAnswerText ?? '',
    criticalThinkingModelAnswerText: initialValues?.criticalThinking?.modelAnswerText ?? '',
    criticalThinkingScore: initialValues?.criticalThinkingScore ?? CRITICAL_THINKING_SCORE_TIERS[0],
  };
}

function toCreateInput(
  form: FormState,
  taxonomy: SyllabusTaxonomyDomain[],
): CreateContentBankItemInput {
  const topic = topicsFor(taxonomy, form.domainId, form.sectionId, form.subsectionId).find(
    (candidate) => candidate.id === form.topicId,
  );
  const context = form.context.trim();
  const base: CreateContentBankItemInput = {
    question: form.question.trim(),
    // `topic` (name) is still sent alongside `topicId` — the Admin table's optimistic row has no
    // other way to show a topic name before the next refetch.
    topic: topic?.name ?? '',
    topicId: form.topicId,
    type: form.type,
    status: form.status,
    aiExplanationText: form.aiExplanationText.trim(),
    context: context.length > 0 ? { type: 'text', markdown: context } : null,
  };

  if (form.type === 'multiple-choice') {
    // Resolve correctness by value *before* filtering blanks, so a blank row earlier in the list
    // can't shift the correct option's position relative to the submitted array.
    const correctText = form.options[form.correctOptionIndex]?.trim() ?? '';
    return {
      ...base,
      options: form.options.map((option) => option.trim()).filter((option) => option.length > 0),
      correctAnswer: correctText,
    };
  }

  if (form.type === 'short-answer') {
    return {
      ...base,
      shortAnswer: {
        answers: form.shortAnswer.answers.map((answer) => answer.trim()).filter(Boolean),
      },
    };
  }

  if (form.type === 'description') {
    return {
      ...base,
      description: { modelAnswerText: form.descriptionModelAnswerText.trim() },
    };
  }

  return {
    ...base,
    criticalThinking: { modelAnswerText: form.criticalThinkingModelAnswerText.trim() },
    criticalThinkingScore: form.criticalThinkingScore,
  };
}

/** A Topic must actually resolve against the current taxonomy — empty only while the taxonomy
 *  is still loading (an empty `taxonomy` prop) or genuinely has no data. */
function isTaxonomySectionValid(form: FormState): boolean {
  return form.topicId.trim().length > 0;
}

/** Every item type needs an explanation shown to the student after answering. */
function isExplanationValid(form: FormState): boolean {
  return form.aiExplanationText.trim().length > 0;
}

/** An MCQ form is valid once it has at least `MIN_OPTIONS` non-empty options and the picked
 *  correct option is one of them (and still non-empty) — matches the binary, no-partial-credit
 *  grading pipeline, which needs exactly one unambiguous correct answer text to compare against. */
function isMcqSectionValid(form: FormState): boolean {
  if (form.type !== 'multiple-choice') return true;
  const filledOptions = form.options.filter((option) => option.trim().length > 0);
  const correctText = form.options[form.correctOptionIndex]?.trim();
  return filledOptions.length >= MIN_OPTIONS && !!correctText;
}

function isShortAnswerSectionValid(form: FormState): boolean {
  if (form.type !== 'short-answer') return true;
  return isShortAnswerContentValid(form.shortAnswer);
}

function isDescriptionSectionValid(form: FormState): boolean {
  if (form.type !== 'description') return true;
  return form.descriptionModelAnswerText.trim().length > 0;
}

function isCriticalThinkingSectionValid(form: FormState): boolean {
  if (form.type !== 'critical-thinking') return true;
  return form.criticalThinkingModelAnswerText.trim().length > 0;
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
      <span className="text-xs font-semibold text-pb-ink">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full resize-none rounded-2xl border border-pb-border bg-pb-surface px-4 py-3 text-sm text-pb-ink placeholder:text-pb-faint outline-none transition-[border-color] duration-200 focus:border-pb-ink"
      />
    </label>
  );
}

/**
 * @description Up-to-6-option editor for a multiple-choice item's options. Each row is a radio
 * (marks the correct option) plus its text; an option *is* its own text (no stored id) — the
 * letter shown per row is a purely positional display label, recomputed from the row's current
 * index.
 */
function McqOptionsEditor({
  options,
  correctOptionIndex,
  onOptionTextChange,
  onCorrectOptionChange,
  onAddOption,
  onRemoveOption,
}: {
  options: string[];
  correctOptionIndex: number;
  onOptionTextChange: (index: number, text: string) => void;
  onCorrectOptionChange: (index: number) => void;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-pb-ink">Options</span>
        <span className="text-[10px] text-pb-muted">Select the radio for the correct answer</span>
      </div>
      <div className="flex flex-col gap-2">
        {options.map((option, index) => {
          const letter = optionLetterAt(index);
          return (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct-option"
                aria-label={`Mark option ${letter} as correct`}
                checked={index === correctOptionIndex}
                onChange={() => onCorrectOptionChange(index)}
                className="size-4 shrink-0 accent-[#f5b731]"
              />
              <span className="w-5 shrink-0 text-center text-xs font-semibold text-[#99a1af]">
                {letter}
              </span>
              <input
                type="text"
                value={option}
                onChange={(event) => onOptionTextChange(index, event.target.value)}
                placeholder={`Option ${letter}`}
                className="h-[35px] flex-1 rounded-lg border border-[#e5e7eb] px-3 text-sm text-[#111827] placeholder:text-[#111827]/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onRemoveOption(index)}
                disabled={options.length <= MIN_OPTIONS}
                aria-label={`Remove option ${letter}`}
                className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onAddOption}
        disabled={options.length >= MAX_OPTIONS}
        className="flex w-fit items-center gap-1.5 pb-hit rounded-full px-2.5 py-1.5 text-xs font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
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
  /** The full Domain → Section → Subsection → Topic tree backing the cascading selector — an
   *  empty array (e.g. still loading) disables submission until it arrives. */
  taxonomy: SyllabusTaxonomyDomain[];
  /** Pre-fills the form — used to restore a failed attempt when the admin retries. */
  initialValues?: CreateContentBankItemInput;
  /** Statuses the author may pick, in order. Defaults to all three; the Admin reviewer gets Draft
   *  and Under review only, since publishing needs a second person's approval. */
  statusOptions?: ContentBankStatus[];
  /** `edit` retitles the modal and hides Status: an edit never changes where the question is in
   *  review (that's what Approve, Reject and Send for review are for). Defaults to `add`. */
  mode?: 'add' | 'edit';
}

const ALL_STATUSES: ContentBankStatus[] = STATUS_OPTIONS.map((option) => option.value);

/**
 * @description The Content Bank item editor modal. One Type dropdown drives which body renders:
 * Multiple Choice gets Options + Correct Answer (binary auto-scoring); Short Answer gets a plain
 * list of accepted answers, one per blank already named in the question text (deterministic
 * positional exact-match, no AI); Description gets a Model Answer field (AI-graded against it, to
 * one fixed standard — no per-item leniency pick); Critical Thinking is the same as Description
 * plus an admin-adjustable Score ({40,60,80,100}). Every type also gets an optional Context field
 * (shown above the question) and a required AI Explanation (shown to the student after
 * answering). The AI grading pipeline for Description/Critical Thinking is authoring-only for now
 * — a redesigned rubric is deferred (see `TO-RESOLVE.md`). Submission itself (success/failure) is
 * the caller's responsibility — this component only collects and validates the form.
 * @param props - Open state, close/submit handlers, the topic list, and optional pre-fill values.
 */
export function AddQuestionModal({
  open,
  onClose,
  onSubmit,
  taxonomy,
  initialValues,
  statusOptions = ALL_STATUSES,
  mode = 'add',
}: AddQuestionModalProps): React.JSX.Element {
  const isEdit = mode === 'edit';
  const statusChoices = STATUS_OPTIONS.filter((option) => statusOptions.includes(option.value));
  const [form, setForm] = useState<FormState>(() =>
    buildDefaultFormState(taxonomy, initialValues, statusOptions),
  );
  const [submitting, setSubmitting] = useState(false);

  // Only reset when the modal transitions open — not on every keystroke re-render, so `taxonomy`
  // and `initialValues` are deliberately left out of the dependency list.
  useEffect(() => {
    if (open) {
      setForm(buildDefaultFormState(taxonomy, initialValues, statusOptions));
      setSubmitting(false);
    }
  }, [open]);

  const isValid =
    form.question.trim().length > 0 &&
    isTaxonomySectionValid(form) &&
    isExplanationValid(form) &&
    isMcqSectionValid(form) &&
    isShortAnswerSectionValid(form) &&
    isDescriptionSectionValid(form) &&
    isCriticalThinkingSectionValid(form);

  function updateForm<Key extends keyof FormState>(key: Key, value: FormState[Key]): void {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  // Each cascade level resets everything below it to that level's own first option — picking a
  // new Domain makes the old Section/Subsection/Topic selections meaningless.
  function selectDomain(domainId: string): void {
    const sectionId = sectionsFor(taxonomy, domainId)[0]?.id ?? '';
    const subsectionId = subsectionsFor(taxonomy, domainId, sectionId)[0]?.id ?? '';
    const topicId = topicsFor(taxonomy, domainId, sectionId, subsectionId)[0]?.id ?? '';
    setForm((prev) => ({ ...prev, domainId, sectionId, subsectionId, topicId }));
  }
  function selectSection(sectionId: string): void {
    setForm((prev) => {
      const subsectionId = subsectionsFor(taxonomy, prev.domainId, sectionId)[0]?.id ?? '';
      const topicId = topicsFor(taxonomy, prev.domainId, sectionId, subsectionId)[0]?.id ?? '';
      return { ...prev, sectionId, subsectionId, topicId };
    });
  }
  function selectSubsection(subsectionId: string): void {
    setForm((prev) => {
      const topicId = topicsFor(taxonomy, prev.domainId, prev.sectionId, subsectionId)[0]?.id ?? '';
      return { ...prev, subsectionId, topicId };
    });
  }
  function selectTopic(topicId: string): void {
    setForm((prev) => ({ ...prev, topicId }));
  }

  function updateOptionText(index: number, text: string): void {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((option, i) => (i === index ? text : option)),
    }));
  }

  function addOption(): void {
    setForm((prev) =>
      prev.options.length >= MAX_OPTIONS ? prev : { ...prev, options: [...prev.options, ''] },
    );
  }

  // Removing a row shifts every later row's index — `correctOptionIndex` has to follow the
  // surviving option's *identity* through that reindex, not just keep its old position (which may
  // now point at a different option, or none at all).
  function removeOption(index: number): void {
    setForm((prev) => {
      if (prev.options.length <= MIN_OPTIONS) return prev;
      const options = prev.options.filter((_, i) => i !== index);

      let correctOptionIndex = prev.correctOptionIndex;
      if (index === prev.correctOptionIndex) {
        correctOptionIndex = -1;
      } else if (index < prev.correctOptionIndex) {
        correctOptionIndex = prev.correctOptionIndex - 1;
      }

      return { ...prev, options, correctOptionIndex };
    });
  }

  async function handleSubmit(): Promise<void> {
    if (!isValid || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit(toCreateInput(form, taxonomy));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      panelClassName="flex max-h-[85vh] w-full max-w-[672px] flex-col overflow-hidden rounded-[24px] border border-pb-border bg-pb-surface shadow-pb-modal"
      backdropClassName="bg-[rgba(var(--pb-shade),0.32)]"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-pb-divider px-6 py-5">
        <h2 className="text-[17px] font-bold text-pb-ink">
          {isEdit ? 'Edit question' : 'Add question'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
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

        <FieldTextarea
          label="Context (optional, shown above the question)"
          value={form.context}
          onChange={(value) => updateForm('context', value)}
          placeholder="e.g. a code snippet the question refers to…"
          rows={2}
        />

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-pb-ink">Syllabus Location</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldSelect
              label="Domain"
              value={form.domainId}
              options={taxonomy.map((domain) => ({ value: domain.id, label: domain.name }))}
              onChange={selectDomain}
            />
            <FieldSelect
              label="Section"
              value={form.sectionId}
              options={sectionsFor(taxonomy, form.domainId).map((section) => ({
                value: section.id,
                label: section.name,
              }))}
              onChange={selectSection}
            />
            <FieldSelect
              label="Subsection"
              value={form.subsectionId}
              options={subsectionsFor(taxonomy, form.domainId, form.sectionId).map(
                (subsection) => ({
                  value: subsection.id,
                  label: subsection.name,
                }),
              )}
              onChange={selectSubsection}
            />
            <FieldSelect
              label="Topic"
              value={form.topicId}
              options={topicsFor(taxonomy, form.domainId, form.sectionId, form.subsectionId).map(
                (topic) => ({ value: topic.id, label: topic.name }),
              )}
              onChange={selectTopic}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FieldSelect
            label="Question Type"
            value={form.type}
            options={TYPE_OPTIONS}
            onChange={(value) => updateForm('type', value)}
          />
          {isEdit ? null : (
            <FieldSelect
              label="Status"
              value={form.status}
              options={statusChoices}
              onChange={(value) => updateForm('status', value)}
            />
          )}
        </div>

        {form.type === 'multiple-choice' ? (
          <>
            <McqOptionsEditor
              options={form.options}
              correctOptionIndex={form.correctOptionIndex}
              onOptionTextChange={updateOptionText}
              onCorrectOptionChange={(index) => updateForm('correctOptionIndex', index)}
              onAddOption={addOption}
              onRemoveOption={removeOption}
            />
            <FieldTextarea
              label="AI Explanation (shown to the student after answering)"
              value={form.aiExplanationText}
              onChange={(value) => updateForm('aiExplanationText', value)}
            />
            <div className="border-t border-pb-divider pt-5">
              <p className="text-[15px] font-bold text-pb-ink">Scoring</p>
              <p className="pt-0.5 text-xs text-pb-muted">
                Binary, all-or-nothing — an exact match on the correct option earns the full 5
                points, otherwise 0.
              </p>
            </div>
          </>
        ) : form.type === 'short-answer' ? (
          <>
            <ShortAnswerAnswersEditor
              value={form.shortAnswer}
              onChange={(shortAnswer) => updateForm('shortAnswer', shortAnswer)}
            />
            <FieldTextarea
              label="AI Explanation (shown to the student after answering)"
              value={form.aiExplanationText}
              onChange={(value) => updateForm('aiExplanationText', value)}
            />
            <div className="border-t border-pb-divider pt-5">
              <p className="text-[15px] font-bold text-pb-ink">Scoring</p>
              <p className="pt-0.5 text-xs text-pb-muted">
                Deterministic, no AI — exact match, position by position, against the accepted
                answers above; worth a fixed 10 points.
              </p>
            </div>
          </>
        ) : form.type === 'description' ? (
          <>
            <FieldTextarea
              label="Model Answer (used for AI grading)"
              value={form.descriptionModelAnswerText}
              onChange={(value) => updateForm('descriptionModelAnswerText', value)}
            />
            <FieldTextarea
              label="AI Explanation (shown to the student after answering)"
              value={form.aiExplanationText}
              onChange={(value) => updateForm('aiExplanationText', value)}
            />
            <div className="border-t border-pb-divider pt-5">
              <p className="text-[15px] font-bold text-pb-ink">Scoring</p>
              <p className="pt-0.5 text-xs text-pb-muted">
                Scored by AI against the Model Answer above, to one fixed standard (no per-item
                leniency pick) — worth a fixed 30 points. A redesigned rubric is deferred.
              </p>
            </div>
          </>
        ) : (
          <>
            <FieldTextarea
              label="Model Answer (used for AI grading)"
              value={form.criticalThinkingModelAnswerText}
              onChange={(value) => updateForm('criticalThinkingModelAnswerText', value)}
            />
            <FieldTextarea
              label="AI Explanation (shown to the student after answering)"
              value={form.aiExplanationText}
              onChange={(value) => updateForm('aiExplanationText', value)}
            />
            <FieldSelect
              label="Score"
              value={String(form.criticalThinkingScore)}
              options={CRITICAL_THINKING_SCORE_OPTIONS}
              onChange={(value) => updateForm('criticalThinkingScore', Number(value))}
            />
            <div className="border-t border-pb-divider pt-5">
              <p className="text-[15px] font-bold text-pb-ink">Scoring</p>
              <p className="pt-0.5 text-xs text-pb-muted">
                Scored by AI against the Model Answer above, to one fixed standard (no per-item
                leniency pick) — worth the Score picked here. A redesigned rubric is deferred.
              </p>
            </div>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-pb-divider px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="pb-hit rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-[18px] py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!isValid || submitting}
          className="pb-hit rounded-full border-[1.5px] border-pb-ink bg-pb-ink px-[18px] py-2.5 text-sm font-semibold text-pb-surface transition-[background-color] duration-200 hover:bg-pb-ink-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isEdit
            ? submitting
              ? 'Saving…'
              : 'Save changes'
            : submitting
              ? 'Adding…'
              : 'Add Question'}
        </button>
      </div>
    </Modal>
  );
}
