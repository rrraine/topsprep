'use client';

import type {
  ContentBankItemType,
  ContentBankStatus,
  CreateContentBankItemInput,
  PracticeItemContext,
  ShortAnswerContentData,
  StaticRubricCriterion,
  SyllabusTaxonomyDomain,
  SyllabusTaxonomySection,
  SyllabusTaxonomySubsection,
  SyllabusTaxonomyTopic,
} from '@topsprep/types';
import {
  CONTENT_BANK_IMAGE_CONTENT_TYPES,
  CRITICAL_THINKING_SCORE_TIERS,
  DESCRIPTIVE_RUBRIC,
  isDiagramKind,
  isRubricCustomized,
  isRubricValid,
  PRACTICAL_KIND_LABELS,
  PRACTICAL_KINDS,
  type PracticalKindValue,
} from '@topsprep/types';
import { useEffect, useState } from 'react';
import { useGuidedTour } from '../../hooks/useGuidedTour';
import { useImageUpload } from '../../hooks/useImageUpload';
import { useSessionIdentity } from '../../hooks/useSessionIdentity';
import { FieldSelect } from '../FieldSelect';
import { HelpIcon } from '../icons/HelpIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';
import { PbGuidedTour, type PbGuidedTourStep } from '../pebble/PbGuidedTour';
import { splitSubQuestionPrompt, subQuestionKindsForDisplay } from '../shared/AnswerInputs';
import { DrawioCanvas } from '../diagram/DrawioCanvas';
import { MAX_OPTIONS, MIN_OPTIONS, optionLetterAt } from './mcq-options.constant';
import {
  BLANK_PRACTICAL_STATE,
  buildPracticalPayload,
  practicalStateFromItem,
  validatePracticalFields,
  type PracticalFieldsState,
} from './practical-fields';
import { PracticalTaskFields } from './PracticalTaskFields';
import { RubricPanel } from './RubricPanel';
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

type ContextKind = 'none' | 'text' | 'image';

const CONTEXT_KIND_OPTIONS: { value: ContextKind; label: string }[] = [
  { value: 'none', label: 'No context' },
  { value: 'text', label: 'Text, code or table (Markdown)' },
  { value: 'image', label: 'Image (e.g. a UML diagram)' },
];

/** How the question bank's question text points at its context block — every context-backed item
 *  says "the [Context]". The server enforces the same rule. */
const CONTEXT_REFERENCE = '[Context]';

/** A site path (the Student app's `/question-images/…`) or an http(s) URL — matches the server. */
const CONTEXT_IMAGE_URL_PATTERN = /^(\/[^/]|https?:\/\/)/;

const MIN_SUB_QUESTIONS = 2;
const MAX_SUB_QUESTIONS = 6;

/** One part of a multi-part Description/Critical Thinking question. */
interface SubQuestionDraft {
  prompt: string;
  /** Written parts: the model answer text. Drawn parts: the model diagram's draw.io XML. */
  modelAnswer: string;
  /** The diagram kind the student draws for this part (`///(n:KIND)`), or `null` for a written part. */
  kind: PracticalKindValue | null;
}

/** The diagram kinds a sub-question can be drawn as (everything except code). */
const SUB_QUESTION_DIAGRAM_KINDS = PRACTICAL_KINDS.filter(isDiagramKind);
const SUB_QUESTION_KIND_OPTIONS: { value: string; label: string }[] = [
  { value: 'WRITTEN', label: 'Written answer' },
  ...SUB_QUESTION_DIAGRAM_KINDS.map((kind) => ({
    value: kind,
    label: `Draw: ${PRACTICAL_KIND_LABELS[kind]}`,
  })),
];
const SUB_QUESTION_MODEL_DIAGRAM_HEIGHT = 380;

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
  /** Which kind of context block (if any) is shown above the question. */
  contextKind: ContextKind;
  /** `contextKind: 'text'` — Markdown: prose, a table, or a fenced code snippet. */
  context: string;
  /** `contextKind: 'image'` — where the image is served from, e.g. `/question-images/q1.png`. */
  contextImageUrl: string;
  /** `contextKind: 'image'` — required; shown in the image's place when it doesn't load. */
  contextImageAltText: string;
  /** Description/Critical Thinking only — empty for a single-part question, otherwise one entry per
   *  `///(n)` part, with `question` holding the shared stem. */
  subQuestions: SubQuestionDraft[];
  shortAnswer: ShortAnswerContentData;
  descriptionModelAnswerText: string;
  criticalThinkingModelAnswerText: string;
  criticalThinkingScore: number;
  /** Critical Thinking only: a Practical Playground (diagram/code) task. */
  practical: PracticalFieldsState;
  /** Description/non-practical Critical Thinking only — the AI-grading rubric, seeded from the
   *  item's own stored custom rubric (edit mode) or the live default. */
  rubric: StaticRubricCriterion[];
  /** Locked by default in both add and edit mode — unlocked via the rubric panel's Edit button. */
  rubricLocked: boolean;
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
  const context = initialValues?.context ?? null;
  const modelAnswerText =
    initialValues?.description?.modelAnswerText ??
    initialValues?.criticalThinking?.modelAnswerText ??
    '';
  const { stem, parts } = splitSubQuestionPrompt(initialValues?.question ?? '');
  const partAnswers =
    parts.length > 1 ? splitLabelledModelAnswer(modelAnswerText, parts.length) : [];
  // Explicit markers only: the form shows what is stored, never a guess from the wording.
  const kinds = subQuestionKindsForDisplay(initialValues?.question ?? '', parts.length, {
    infer: false,
  });
  const subQuestions: SubQuestionDraft[] =
    parts.length > 1
      ? parts.map((prompt, index) => ({
          prompt,
          modelAnswer: partAnswers[index] ?? '',
          kind: kinds[index] ?? null,
        }))
      : [];
  return {
    question: subQuestions.length > 0 ? stem : (initialValues?.question ?? ''),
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
    contextKind: context?.type ?? 'none',
    context: context?.type === 'text' ? context.markdown : '',
    contextImageUrl: context?.type === 'image' ? context.imageUrl : '',
    contextImageAltText: context?.type === 'image' ? context.altText : '',
    subQuestions,
    shortAnswer: initialValues?.shortAnswer ?? createBlankShortAnswer(),
    descriptionModelAnswerText:
      subQuestions.length > 0 ? '' : (initialValues?.description?.modelAnswerText ?? ''),
    criticalThinkingModelAnswerText:
      subQuestions.length > 0 ? '' : (initialValues?.criticalThinking?.modelAnswerText ?? ''),
    criticalThinkingScore: initialValues?.criticalThinkingScore ?? CRITICAL_THINKING_SCORE_TIERS[0],
    practical: initialValues ? practicalStateFromItem(initialValues) : BLANK_PRACTICAL_STATE,
    rubric: structuredClone(
      initialValues?.description?.rubric ??
        initialValues?.criticalThinking?.rubric ??
        DESCRIPTIVE_RUBRIC,
    ) as StaticRubricCriterion[],
    rubricLocked: true,
  };
}

/** @description Reverse of `joinLabelledModelAnswer` — the "Question 1: …" parts of a stored
 *  multi-part model answer, or an empty array when it isn't in that shape. */
function splitLabelledModelAnswer(text: string, count: number): string[] {
  const labels = [...text.matchAll(/^Question (\d+):[ \t]*/gm)];
  if (labels.length !== count) return [];
  return labels.map((label, position) =>
    text.slice(label.index! + label[0].length, labels[position + 1]?.index ?? text.length).trim(),
  );
}

/** One model answer per sub-question, labelled the way the server stores and grades them. */
function joinLabelledModelAnswer(subQuestions: SubQuestionDraft[]): string {
  return subQuestions
    .map((part, index) => `Question ${index + 1}: ${part.modelAnswer.trim()}`)
    .join('\n\n');
}

/** @description The question bank's multi-part layout: the stem, then `///SUBQUESTIONS`, then one
 *  `///(n)` header per part — the shape `splitSubQuestionPrompt` reads back for students. */
function buildQuestionText(stem: string, subQuestions: SubQuestionDraft[]): string {
  if (subQuestions.length === 0) return stem;
  const parts = subQuestions.map(
    (part, index) => `///(${index + 1}${part.kind ? `:${part.kind}` : ''})\n${part.prompt.trim()}`,
  );
  return `${stem}\n\n///SUBQUESTIONS\n${parts.join('\n')}`;
}

/** A practical task (diagram/code) is a single, unsplit question. */
function isPractical(form: FormState): boolean {
  return form.type === 'critical-thinking' && form.practical.enabled;
}

function hasSubQuestions(form: FormState): boolean {
  return (
    !isPractical(form) &&
    (form.type === 'description' || form.type === 'critical-thinking') &&
    form.subQuestions.length > 0
  );
}

function toContext(form: FormState): PracticeItemContext | null {
  if (form.contextKind === 'text') {
    const markdown = form.context.trim();
    return markdown ? { type: 'text', markdown } : null;
  }
  if (form.contextKind === 'image') {
    return {
      type: 'image',
      imageUrl: form.contextImageUrl.trim(),
      altText: form.contextImageAltText.trim(),
    };
  }
  return null;
}

function toCreateInput(
  form: FormState,
  taxonomy: SyllabusTaxonomyDomain[],
): CreateContentBankItemInput {
  const topic = topicsFor(taxonomy, form.domainId, form.sectionId, form.subsectionId).find(
    (candidate) => candidate.id === form.topicId,
  );
  const subQuestions = hasSubQuestions(form) ? form.subQuestions : [];
  const base: CreateContentBankItemInput = {
    question: buildQuestionText(form.question.trim(), subQuestions),
    // `topic` (name) is still sent alongside `topicId` — the Admin table's optimistic row has no
    // other way to show a topic name before the next refetch.
    topic: topic?.name ?? '',
    topicId: form.topicId,
    type: form.type,
    status: form.status,
    aiExplanationText: form.aiExplanationText.trim(),
    context: toContext(form),
  };
  const subQuestionCount = subQuestions.length > 0 ? { subQuestionCount: subQuestions.length } : {};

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

  const rubricField = isRubricCustomized(form.rubric) ? { rubric: form.rubric } : {};

  if (form.type === 'description') {
    return {
      ...base,
      description: {
        modelAnswerText:
          subQuestions.length > 0
            ? joinLabelledModelAnswer(subQuestions)
            : form.descriptionModelAnswerText.trim(),
        ...subQuestionCount,
        ...rubricField,
      },
    };
  }

  const practical = isPractical(form) ? buildPracticalPayload(form.practical) : null;
  if (practical) {
    return { ...base, ...practical, criticalThinkingScore: form.criticalThinkingScore };
  }

  return {
    ...base,
    criticalThinking: {
      modelAnswerText:
        subQuestions.length > 0
          ? joinLabelledModelAnswer(subQuestions)
          : form.criticalThinkingModelAnswerText.trim(),
      ...subQuestionCount,
      ...rubricField,
    },
    criticalThinkingScore: form.criticalThinkingScore,
  };
}

/** A Topic must actually resolve against the current taxonomy — empty only while the taxonomy
 *  is still loading (an empty `taxonomy` prop) or genuinely has no data. */
function isTaxonomySectionValid(form: FormState): boolean {
  return form.topicId.trim().length > 0;
}

/** Every new question needs an explanation shown to the student after answering. When editing a
 *  question that never had one (most existing Critical Thinking questions), it may stay empty so
 *  the admin can still fix something else, such as the Score. */
function isExplanationValid(form: FormState, allowEmpty: boolean): boolean {
  return allowEmpty || form.aiExplanationText.trim().length > 0;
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
  if (form.type !== 'description' || hasSubQuestions(form)) return true;
  return form.descriptionModelAnswerText.trim().length > 0;
}

function isCriticalThinkingSectionValid(form: FormState): boolean {
  if (form.type !== 'critical-thinking') return true;
  if (isPractical(form)) return validatePracticalFields(form.practical) === null;
  if (hasSubQuestions(form)) return true;
  return form.criticalThinkingModelAnswerText.trim().length > 0;
}

/** Every part needs its own prompt and model answer — each is graded against its own. */
function isSubQuestionsSectionValid(form: FormState): boolean {
  if (!hasSubQuestions(form)) return true;
  return form.subQuestions.every(
    (part) =>
      part.prompt.trim().length > 0 &&
      part.modelAnswer.trim().length > 0 &&
      // A drawn part's model answer must be an actual draw.io diagram.
      (!part.kind ||
        part.modelAnswer.includes('<mxGraphModel') ||
        part.modelAnswer.includes('<mxfile')),
  );
}

/** A customizable rubric must be complete (every criterion filled, weights summing to exactly
 *  100) before the question can be submitted at all — even as a draft, the lowest-bar status.
 *  Never checked for a practical Critical Thinking item, which keeps its fixed diagram/code
 *  rubric. */
function isRubricSectionValid(form: FormState): boolean {
  if (form.type === 'description') return isRubricValid(form.rubric);
  if (form.type === 'critical-thinking' && !isPractical(form)) return isRubricValid(form.rubric);
  return true;
}

/** @description Why the context block doesn't fit the question bank's format yet, or `null` when
 *  it does — shown under the Context field, since it otherwise just disables the submit button. */
function contextProblem(form: FormState): string | null {
  const mentionsContext = form.question.includes(CONTEXT_REFERENCE);
  if (form.contextKind === 'none') {
    return mentionsContext
      ? `The question mentions ${CONTEXT_REFERENCE} — add a context block, or remove the mention.`
      : null;
  }
  if (form.contextKind === 'text' && !form.context.trim()) {
    return 'Add the context text, or choose "No context".';
  }
  if (form.contextKind === 'image') {
    if (!CONTEXT_IMAGE_URL_PATTERN.test(form.contextImageUrl.trim())) {
      return 'Add the image path (e.g. /question-images/question_id_1_image.png) or an https link.';
    }
    if (!form.contextImageAltText.trim()) {
      return 'Describe the image in the alt text — students see it if the image fails to load.';
    }
  }
  return mentionsContext
    ? null
    : `Refer to the context in the question as ${CONTEXT_REFERENCE}, e.g. "Which line in the ${CONTEXT_REFERENCE} …?"`;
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

/**
 * @description The parts of a multi-part Description/Critical Thinking question — each with its own
 * prompt (a `///(n)` part of the question text) and its own model answer (graded part by part).
 */
function SubQuestionsEditor({
  subQuestions,
  onChange,
  onDiagramPendingChange,
}: {
  subQuestions: SubQuestionDraft[];
  onChange: (subQuestions: SubQuestionDraft[]) => void;
  onDiagramPendingChange?: (pending: boolean) => void;
}): React.JSX.Element {
  function updatePart(index: number, patch: Partial<SubQuestionDraft>): void {
    onChange(subQuestions.map((part, i) => (i === index ? { ...part, ...patch } : part)));
  }

  return (
    <div className="flex flex-col gap-3">
      {subQuestions.map((part, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface-2 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-pb-ink">Sub-question ({index + 1})</span>
            <button
              type="button"
              onClick={() => onChange(subQuestions.filter((_, i) => i !== index))}
              disabled={subQuestions.length <= MIN_SUB_QUESTIONS}
              aria-label={`Remove sub-question ${index + 1}`}
              className="flex size-6 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
          <FieldTextarea
            label="Prompt"
            value={part.prompt}
            onChange={(prompt) => updatePart(index, { prompt })}
            placeholder="e.g. Compare symmetric and asymmetric encryption. (15 pts)"
            rows={2}
          />
          <FieldSelect<string>
            label="How the student answers"
            value={part.kind ?? 'WRITTEN'}
            options={SUB_QUESTION_KIND_OPTIONS}
            onChange={(value) =>
              // The model answer is text for a written part and draw.io XML for a drawn one, so
              // changing between them starts the model answer afresh.
              updatePart(index, {
                kind: value === 'WRITTEN' ? null : (value as PracticalKindValue),
                modelAnswer: '',
              })
            }
          />
          {part.kind ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-pb-ink">
                Model diagram for this part (draw at least 2 labelled shapes)
              </span>
              <DrawioCanvas
                key={`sub-${index}-${part.kind}`}
                value={part.modelAnswer}
                kind={part.kind}
                onChange={(modelAnswer) => updatePart(index, { modelAnswer })}
                onPendingChange={onDiagramPendingChange}
                height={SUB_QUESTION_MODEL_DIAGRAM_HEIGHT}
              />
            </div>
          ) : (
            <FieldTextarea
              label="Model Answer for this part (used for AI grading)"
              value={part.modelAnswer}
              onChange={(modelAnswer) => updatePart(index, { modelAnswer })}
            />
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...subQuestions, { prompt: '', modelAnswer: '', kind: null }])}
        disabled={subQuestions.length >= MAX_SUB_QUESTIONS}
        className="flex w-fit items-center gap-1.5 pb-hit rounded-full px-2.5 py-1.5 text-xs font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <PlusIcon className="size-3" />
        Add sub-question
      </button>
    </div>
  );
}

/**
 * @description Model Answer for a Description/Critical Thinking item — one field for a single-part
 * question, or the `SubQuestionsEditor` once the author splits it into parts (the bank's
 * `///SUBQUESTIONS` layout).
 */
function ModelAnswerSection({
  modelAnswerText,
  onModelAnswerTextChange,
  subQuestions,
  onSubQuestionsChange,
  onDiagramPendingChange,
}: {
  modelAnswerText: string;
  onModelAnswerTextChange: (value: string) => void;
  subQuestions: SubQuestionDraft[];
  onSubQuestionsChange: (subQuestions: SubQuestionDraft[]) => void;
  onDiagramPendingChange?: (pending: boolean) => void;
}): React.JSX.Element {
  const isMultiPart = subQuestions.length > 0;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-xs font-semibold text-pb-ink">
        <input
          type="checkbox"
          checked={isMultiPart}
          onChange={(event) =>
            onSubQuestionsChange(
              event.target.checked
                ? [
                    { prompt: '', modelAnswer: modelAnswerText, kind: null },
                    { prompt: '', modelAnswer: '', kind: null },
                  ]
                : [],
            )
          }
          className="size-4 accent-[#f5b731]"
        />
        This question has sub-questions — the Question above becomes the shared intro
      </label>
      {isMultiPart ? (
        <SubQuestionsEditor
          subQuestions={subQuestions}
          onChange={onSubQuestionsChange}
          onDiagramPendingChange={onDiagramPendingChange}
        />
      ) : (
        <FieldTextarea
          label="Model Answer (used for AI grading)"
          value={modelAnswerText}
          onChange={onModelAnswerTextChange}
        />
      )}
    </div>
  );
}

/**
 * @description The modal's own guided tour — the question bank's format rules live here, so this
 * is where authors need them spelled out. Only Admins can publish; reviewers see the two statuses
 * they can pick, and an edit has no Status field or "Save & add another".
 */
function addQuestionTourSteps(isEdit: boolean, canPublish: boolean): PbGuidedTourStep[] {
  return [
    {
      targetId: 'aq-question',
      title: 'The question',
      body: 'Write the prompt. If it uses code or an image, refer to it as [Context], e.g. "Which line in the [Context] fails?"',
    },
    {
      targetId: 'aq-context',
      title: 'Context',
      body: 'Optional code, table or image shown above the question. An image needs its path (e.g. /question-images/…) and alt text describing it.',
    },
    {
      targetId: 'aq-location',
      title: 'Syllabus location',
      body: 'Pick Domain, Section, Subsection, then the Topic this question tests.',
    },
    {
      targetId: 'aq-type',
      title: isEdit ? 'Type' : 'Type and status',
      body: isEdit
        ? 'MCQ, Short Answer, Description or Critical Thinking. Editing never changes where the question is in review.'
        : canPublish
          ? 'MCQ, Short Answer, Description or Critical Thinking. Draft keeps it to yourself, Under review sends it to another admin, Published makes it live.'
          : 'MCQ, Short Answer, Description or Critical Thinking. Save it as a Draft, or Under review to send it to someone else for approval.',
    },
    {
      targetId: 'aq-answer',
      title: 'Answer key',
      body: 'Changes with the type: options and the correct one for MCQ, one accepted answer per blank for Short Answer, a model answer for Description and Critical Thinking. Those two can be split into sub-questions, each with its own model answer.',
    },
    {
      targetId: 'aq-actions',
      title: 'Save',
      body: isEdit
        ? 'Save changes keeps the question where it is in review; someone else still has to approve it.'
        : '"Add Question" saves and closes. "Save & add another with same context" keeps the topic, type and context, so you can write a related question (say, a Short Answer about the same diagram).',
    },
  ];
}

export interface AddQuestionModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreateContentBankItemInput) => Promise<void>;
  /** Saves without closing, resolving `true` on success — shows "Save & add another with same
   *  context", which then clears the form but keeps the syllabus location, type, status and context
   *  block, for authoring related questions about the same code or diagram. Omit to hide it (and
   *  it's always hidden in `edit` mode). */
  onSubmitAndContinue?: (input: CreateContentBankItemInput) => Promise<boolean>;
  /** Uploads a context-image file (e.g. to the API, which forwards it to Backblaze B2) and resolves to its
   *  public URL. Omit to show only the plain URL/path text field, with no file picker. */
  onUploadContextImage?: (file: File) => Promise<string>;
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
 * plus an admin-adjustable Score ({40,60,80,100}); both can be split into sub-questions (the bank's
 * `///SUBQUESTIONS` layout, one model answer per part). Every type also gets an optional Context
 * block — Markdown text/code/table or an image with alt text — which the question must refer to as
 * "[Context]", and a required AI Explanation (shown to the student after answering). The AI grading pipeline for Description/Critical Thinking is authoring-only for now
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
  onSubmitAndContinue,
  onUploadContextImage,
}: AddQuestionModalProps): React.JSX.Element {
  const isEdit = mode === 'edit';
  const statusChoices = STATUS_OPTIONS.filter((option) => statusOptions.includes(option.value));
  const [form, setForm] = useState<FormState>(() =>
    buildDefaultFormState(taxonomy, initialValues, statusOptions),
  );
  const [submitting, setSubmitting] = useState(false);
  // Bumped whenever the form is reloaded, so the model-diagram editor restarts with the new item.
  const [formVersion, setFormVersion] = useState(0);
  // True while the model diagram's last edit hasn't reached `form` yet (an ~0.8 s debounce).
  // Save waits for it, so it never submits an out-of-date diagram.
  const [diagramPending, setDiagramPending] = useState(false);
  const contextImageUpload = useImageUpload(
    onUploadContextImage ??
      (() => Promise.reject(new Error('Image upload is not available here.'))),
  );
  // Auto-plays the first time this account opens the Add form on this device: the email is
  // withheld while the modal is closed (and when editing), so `useGuidedTour` decides on open.
  const email = useSessionIdentity()?.email ?? '';
  const [tourOpen, setTourOpen] = useGuidedTour('add-question', open && !isEdit ? email : '');

  // Only reset when the modal transitions open — not on every keystroke re-render, so `taxonomy`
  // and `initialValues` are deliberately left out of the dependency list.
  useEffect(() => {
    if (open) {
      setForm(buildDefaultFormState(taxonomy, initialValues, statusOptions));
      setFormVersion((version) => version + 1);
      setDiagramPending(false);
      setSubmitting(false);
    }
  }, [open]);

  const isValid =
    form.question.trim().length > 0 &&
    isTaxonomySectionValid(form) &&
    isExplanationValid(form, isEdit && !initialValues?.aiExplanationText?.trim()) &&
    isMcqSectionValid(form) &&
    isShortAnswerSectionValid(form) &&
    isDescriptionSectionValid(form) &&
    isCriticalThinkingSectionValid(form) &&
    isSubQuestionsSectionValid(form) &&
    isRubricSectionValid(form) &&
    contextProblem(form) === null &&
    !diagramPending;
  const contextHint = contextProblem(form);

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

  // On success, start the next question from a blank form that still sits in the same syllabus
  // spot with the same context block — on failure the form is left as-is to fix and retry.
  async function handleSubmitAndContinue(): Promise<void> {
    if (!onSubmitAndContinue || !isValid || submitting) return;
    setSubmitting(true);
    try {
      if (await onSubmitAndContinue(toCreateInput(form, taxonomy))) {
        setForm((prev) => ({
          ...buildDefaultFormState(taxonomy, undefined, statusOptions),
          domainId: prev.domainId,
          sectionId: prev.sectionId,
          subsectionId: prev.subsectionId,
          topicId: prev.topicId,
          type: prev.type,
          status: prev.status,
          contextKind: prev.contextKind,
          context: prev.context,
          contextImageUrl: prev.contextImageUrl,
          contextImageAltText: prev.contextImageAltText,
        }));
        setFormVersion((version) => version + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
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
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              aria-label="Help"
              title="Show how this form works"
              className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
            >
              <HelpIcon className="size-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="pb-hit flex size-8 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
            >
              <XIcon className="size-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          <div id="aq-question">
            <FieldTextarea
              label="Question"
              value={form.question}
              onChange={(value) => updateForm('question', value)}
              placeholder="Type the question prompt…"
            />
          </div>

          <div id="aq-context" className="flex flex-col gap-3">
            <FieldSelect
              label="Context (optional, shown above the question)"
              value={form.contextKind}
              options={CONTEXT_KIND_OPTIONS}
              onChange={(value) => updateForm('contextKind', value)}
            />
            {form.contextKind === 'text' ? (
              <FieldTextarea
                label="Context text (Markdown)"
                value={form.context}
                onChange={(value) => updateForm('context', value)}
                placeholder={'e.g. a fenced code block:\n```java\nint[] arr = {1, 2, 3};\n```'}
                rows={4}
              />
            ) : form.contextKind === 'image' ? (
              <>
                {onUploadContextImage ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-pb-ink">Upload image</span>
                    <input
                      type="file"
                      accept={CONTENT_BANK_IMAGE_CONTENT_TYPES.join(',')}
                      disabled={contextImageUpload.uploading}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        void contextImageUpload.upload(file).then((url) => {
                          if (url) updateForm('contextImageUrl', url);
                        });
                      }}
                      className="text-sm text-pb-ink"
                    />
                    {contextImageUpload.uploading ? (
                      <p className="text-xs text-pb-muted">Uploading…</p>
                    ) : null}
                    {contextImageUpload.error ? (
                      <p className="text-xs text-pb-red-600">{contextImageUpload.error}</p>
                    ) : null}
                    {form.contextImageUrl ? (
                      <img
                        src={form.contextImageUrl}
                        alt=""
                        className="max-h-32 w-auto self-start rounded-lg border border-pb-border object-contain"
                      />
                    ) : null}
                  </div>
                ) : null}
                <label className="flex w-full flex-col gap-1.5">
                  <span className="text-xs font-semibold text-pb-ink">
                    {onUploadContextImage ? 'Or paste an image path/link' : 'Image path or link'}
                  </span>
                  <input
                    type="text"
                    value={form.contextImageUrl}
                    onChange={(event) => updateForm('contextImageUrl', event.target.value)}
                    placeholder="/question-images/question_id_1_image.png"
                    className="h-11 w-full rounded-full border border-pb-border bg-pb-surface px-[18px] text-sm text-pb-ink placeholder:text-pb-faint outline-none transition-[border-color] duration-200 focus:border-pb-ink"
                  />
                </label>
                <FieldTextarea
                  label="Alt text (describe the image — shown if it fails to load)"
                  value={form.contextImageAltText}
                  onChange={(value) => updateForm('contextImageAltText', value)}
                  rows={2}
                />
              </>
            ) : null}
            {contextHint ? <p className="text-xs text-pb-red-600">{contextHint}</p> : null}
          </div>

          <div id="aq-location" className="flex flex-col gap-2">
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

          <div id="aq-type" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

          <div id="aq-answer" className="flex flex-col gap-5">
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
                <ModelAnswerSection
                  modelAnswerText={form.descriptionModelAnswerText}
                  onModelAnswerTextChange={(value) =>
                    updateForm('descriptionModelAnswerText', value)
                  }
                  subQuestions={form.subQuestions}
                  onSubQuestionsChange={(value) => updateForm('subQuestions', value)}
                  onDiagramPendingChange={setDiagramPending}
                />
                <FieldTextarea
                  label="AI Explanation (shown to the student after answering)"
                  value={form.aiExplanationText}
                  onChange={(value) => updateForm('aiExplanationText', value)}
                />
                <p className="text-xs text-pb-muted">
                  Scored by AI against the Model Answer above (part by part when it has
                  sub-questions) — worth a fixed 30 points.
                </p>
                <RubricPanel
                  rubric={form.rubric}
                  locked={form.rubricLocked}
                  onLockedChange={(value) => updateForm('rubricLocked', value)}
                  onRubricChange={(value) => updateForm('rubric', value)}
                />
              </>
            ) : (
              <>
                <PracticalTaskFields
                  value={form.practical}
                  onChange={(value) => updateForm('practical', value)}
                  canvasKey={`${isEdit ? 'edit' : 'new'}-${formVersion}`}
                  onDiagramPendingChange={setDiagramPending}
                />
                {form.practical.enabled ? null : (
                  <>
                    <ModelAnswerSection
                      modelAnswerText={form.criticalThinkingModelAnswerText}
                      onModelAnswerTextChange={(value) =>
                        updateForm('criticalThinkingModelAnswerText', value)
                      }
                      subQuestions={form.subQuestions}
                      onSubQuestionsChange={(value) => updateForm('subQuestions', value)}
                      onDiagramPendingChange={setDiagramPending}
                    />
                    <p className="text-xs text-pb-muted">
                      Scored by AI against the Model Answer above — worth the Score picked below.
                    </p>
                    <RubricPanel
                      rubric={form.rubric}
                      locked={form.rubricLocked}
                      onLockedChange={(value) => updateForm('rubricLocked', value)}
                      onRubricChange={(value) => updateForm('rubric', value)}
                    />
                  </>
                )}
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
                {form.practical.enabled ? (
                  <div className="border-t border-pb-divider pt-5">
                    <p className="text-[15px] font-bold text-pb-ink">Scoring</p>
                    <p className="pt-0.5 text-xs text-pb-muted">
                      Scored by AI against the model diagram/code above — worth the Score picked
                      above.
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>

        <div
          id="aq-actions"
          className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-pb-divider px-6 py-4"
        >
          <button
            type="button"
            onClick={onClose}
            className="pb-hit rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-[18px] py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3"
          >
            Cancel
          </button>
          {!isEdit && onSubmitAndContinue ? (
            <button
              type="button"
              onClick={handleSubmitAndContinue}
              disabled={!isValid || submitting}
              className="pb-hit rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-[18px] py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save &amp; add another with same context
            </button>
          ) : null}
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
      {/* A sibling after the `Modal`, not inside its animated (transformed) panel — that would make
       *  the panel, not the viewport, the tour's `position: fixed` frame. */}
      <PbGuidedTour
        steps={addQuestionTourSteps(isEdit, statusOptions.includes('published'))}
        open={open && tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </>
  );
}
