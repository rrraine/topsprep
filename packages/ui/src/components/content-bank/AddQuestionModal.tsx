'use client';

import type {
  ContentBankItemType,
  ContentBankStatus,
  CreateContentBankItemInput,
  IdentificationContentData,
  LeniencyLevel,
  PracticeMcqOption,
  ShortAnswerSubtype,
  SyllabusTaxonomyDomain,
  SyllabusTaxonomySection,
  SyllabusTaxonomySubsection,
  SyllabusTaxonomyTopic,
  WrittenContentData,
} from '@topsprep/types';
import { CRITICAL_THINKING_SCORE_TIERS } from '@topsprep/types';
import { useEffect, useState } from 'react';
import { FieldSelect } from '../FieldSelect';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';
import { MAX_OPTIONS, MIN_OPTIONS, optionLetterAt } from './mcq-options.constant';
import {
  createBlankIdentification,
  createBlankWritten,
  IdentificationEditor,
  isIdentificationValid,
} from './ShortAnswerEditor';

function createBlankOption(index: number): PracticeMcqOption {
  return { id: optionLetterAt(index), text: '' };
}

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

const SHORT_ANSWER_TYPE_OPTIONS: { value: ShortAnswerSubtype; label: string }[] = [
  { value: 'IDENTIFICATION', label: 'Identification' },
  { value: 'WRITTEN', label: 'Short Written Response' },
];

const LENIENCY_OPTIONS: { value: LeniencyLevel; label: string }[] = [
  { value: 'lenient', label: 'Lenient' },
  { value: 'standard', label: 'Standard' },
  { value: 'strict', label: 'Strict' },
];

const CRITICAL_THINKING_SCORE_OPTIONS: { value: string; label: string }[] =
  CRITICAL_THINKING_SCORE_TIERS.map((score) => ({ value: String(score), label: String(score) }));

// Panel widens for Short Answer's Identification form (a growing list of model answers, each
// with its own alias list) — every other type's form fits the compact width.
const WIDE_TYPES: Record<ContentBankItemType, boolean> = {
  'multiple-choice': false,
  'short-answer': true,
  description: false,
  'critical-thinking': false,
};

interface FormState {
  question: string;
  domainId: string;
  sectionId: string;
  subsectionId: string;
  topicId: string;
  type: ContentBankItemType;
  status: ContentBankStatus;
  options: PracticeMcqOption[];
  correctOptionId: string;
  /** Shown to the student after answering — every item type has one. */
  aiExplanationText: string;
  /** Optional markdown shown above the question, e.g. a code snippet. */
  context: string;
  shortAnswerSubtype: ShortAnswerSubtype;
  identification: IdentificationContentData;
  written: WrittenContentData;
  descriptionLeniencyLevel: LeniencyLevel;
  descriptionModelAnswerText: string;
  criticalThinkingLeniencyLevel: LeniencyLevel;
  criticalThinkingModelAnswerText: string;
  criticalThinkingScore: number;
}

function buildDefaultFormState(
  taxonomy: SyllabusTaxonomyDomain[],
  initialValues?: CreateContentBankItemInput,
): FormState {
  const shortAnswer = initialValues?.shortAnswer;
  const location =
    locateTopic(taxonomy, initialValues?.topicId, initialValues?.topic) ??
    firstTaxonomyLocation(taxonomy);
  return {
    question: initialValues?.question ?? '',
    domainId: location.domainId,
    sectionId: location.sectionId,
    subsectionId: location.subsectionId,
    topicId: location.topicId,
    type: initialValues?.type ?? 'multiple-choice',
    status: initialValues?.status ?? 'draft',
    options: initialValues?.options ?? [createBlankOption(0), createBlankOption(1)],
    correctOptionId: initialValues?.correctAnswer ?? '',
    aiExplanationText: initialValues?.aiExplanationText ?? '',
    context:
      initialValues?.context && initialValues.context.type === 'text'
        ? initialValues.context.markdown
        : '',
    shortAnswerSubtype: shortAnswer?.subtype ?? 'IDENTIFICATION',
    identification:
      shortAnswer?.subtype === 'IDENTIFICATION' ? shortAnswer : createBlankIdentification(),
    written: shortAnswer?.subtype === 'WRITTEN' ? shortAnswer : createBlankWritten(),
    descriptionLeniencyLevel: initialValues?.description?.leniencyLevel ?? 'standard',
    descriptionModelAnswerText: initialValues?.description?.modelAnswerText ?? '',
    criticalThinkingLeniencyLevel: initialValues?.criticalThinking?.leniencyLevel ?? 'standard',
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
        form.shortAnswerSubtype === 'IDENTIFICATION'
          ? form.identification
          : { ...form.written, modelAnswerText: form.written.modelAnswerText.trim() },
    };
  }

  if (form.type === 'description') {
    return {
      ...base,
      description: {
        leniencyLevel: form.descriptionLeniencyLevel,
        modelAnswerText: form.descriptionModelAnswerText.trim(),
      },
    };
  }

  return {
    ...base,
    criticalThinking: {
      leniencyLevel: form.criticalThinkingLeniencyLevel,
      modelAnswerText: form.criticalThinkingModelAnswerText.trim(),
    },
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
  if (form.shortAnswerSubtype === 'WRITTEN') {
    return form.written.modelAnswerText.trim().length > 0;
  }
  return isIdentificationValid(form.identification);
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
 * @description Up-to-6-option editor for a multiple-choice item's options. Each row is a radio
 * (marks the correct option) plus its text; ids are positional letters, so adding or removing a
 * row is the only thing allowed to change them (never a manual re-letter).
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
  /** The full Domain → Section → Subsection → Topic tree backing the cascading selector — an
   *  empty array (e.g. still loading) disables submission until it arrives. */
  taxonomy: SyllabusTaxonomyDomain[];
  /** Pre-fills the form — used to restore a failed attempt when the admin retries. */
  initialValues?: CreateContentBankItemInput;
}

/**
 * @description The Content Bank item editor modal. One Type dropdown drives which body renders:
 * Multiple Choice gets Options + Correct Answer (binary auto-scoring); Short Answer gets its own
 * Identification/Written sub-type picker — Identification gets a dedicated model-answer/alias
 * form (deterministic matching), Written gets a Model Answer field (AI-graded against it, fixed
 * standard leniency, worth 10 points); Description gets a Model Answer + Leniency Level picker
 * (AI-graded, worth a fixed 30 points); Critical Thinking is the same as Description plus an
 * admin-adjustable Score ({40,60,80,100}). Every type also gets an optional Context field (shown
 * above the question) and a required AI Explanation (shown to the student after answering).
 * Every AI grading pipeline described above is authoring-only for now — none of them are wired up
 * yet. Submission itself (success/failure) is the caller's responsibility — this component only
 * collects and validates the form.
 * @param props - Open state, close/submit handlers, the topic list, and optional pre-fill values.
 */
export function AddQuestionModal({
  open,
  onClose,
  onSubmit,
  taxonomy,
  initialValues,
}: AddQuestionModalProps): React.JSX.Element {
  const [form, setForm] = useState<FormState>(() => buildDefaultFormState(taxonomy, initialValues));
  const [submitting, setSubmitting] = useState(false);

  // Only reset when the modal transitions open — not on every keystroke re-render, so `taxonomy`
  // and `initialValues` are deliberately left out of the dependency list.
  useEffect(() => {
    if (open) {
      setForm(buildDefaultFormState(taxonomy, initialValues));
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
      await onSubmit(toCreateInput(form, taxonomy));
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

        <FieldTextarea
          label="Context (optional, shown above the question)"
          value={form.context}
          onChange={(value) => updateForm('context', value)}
          placeholder="e.g. a code snippet the question refers to…"
          rows={2}
        />

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[#4a5565]">Syllabus Location</span>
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
              label="AI Explanation (shown to the student after answering)"
              value={form.aiExplanationText}
              onChange={(value) => updateForm('aiExplanationText', value)}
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
              <FieldTextarea
                label="Model Answer (used for AI grading)"
                value={form.written.modelAnswerText}
                onChange={(value) =>
                  updateForm('written', { ...form.written, modelAnswerText: value })
                }
              />
            )}
            <FieldTextarea
              label="AI Explanation (shown to the student after answering)"
              value={form.aiExplanationText}
              onChange={(value) => updateForm('aiExplanationText', value)}
            />
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                {form.shortAnswerSubtype === 'IDENTIFICATION'
                  ? 'Deterministic, no AI — (10 / requiredCount) × matched model answers.'
                  : 'Scored entirely by AI against the Model Answer above, same rubric style as Description — worth a fixed 10 points, standard leniency (not admin-editable).'}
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
            <FieldSelect
              label="Leniency Level"
              value={form.descriptionLeniencyLevel}
              options={LENIENCY_OPTIONS}
              onChange={(value) => updateForm('descriptionLeniencyLevel', value)}
            />
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                Weight-based on the chosen leniency level, scored entirely by AI against the Model
                Answer above — worth a fixed 30 points. The grading pipeline itself isn&apos;t wired
                up yet; this only saves the question for when it is.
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FieldSelect
                label="Leniency Level"
                value={form.criticalThinkingLeniencyLevel}
                options={LENIENCY_OPTIONS}
                onChange={(value) => updateForm('criticalThinkingLeniencyLevel', value)}
              />
              <FieldSelect
                label="Score"
                value={String(form.criticalThinkingScore)}
                options={CRITICAL_THINKING_SCORE_OPTIONS}
                onChange={(value) => updateForm('criticalThinkingScore', Number(value))}
              />
            </div>
            <div className="border-t border-[#f3f4f6] pt-5">
              <p className="font-heading text-sm font-semibold text-[#101828]">Scoring</p>
              <p className="pt-0.5 text-xs text-[#99a1af]">
                Weight-based on the chosen leniency level, scored entirely by AI against the Model
                Answer above — worth the Score picked here, same rubric style as Description. The
                grading pipeline itself isn&apos;t wired up yet; this only saves the question for
                when it is.
              </p>
            </div>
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
