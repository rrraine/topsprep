'use client';

import {
  CONTENT_BANK_IMAGE_CONTENT_TYPES,
  CRITICAL_THINKING_SCORE_TIERS,
  type ContentBankItemType,
  type CreateContentBankItemInput,
  type PracticeItemContext,
  type SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { PB_INPUT, PB_LABEL, PB_TEXTAREA, PbSelect, useImageUpload } from '@topsprep/ui';
import { QUESTION_TYPE_LABEL } from '../../../constants/content-bank.constant';

export interface PreviewSettingsFormProps {
  value: CreateContentBankItemInput;
  taxonomy: SyllabusTaxonomyDomain[];
  onChange: (next: CreateContentBankItemInput) => void;
  /** A practical (diagram or code) question keeps its type; the type picker is then locked. */
  typeLocked: boolean;
  /** Uploads a context-image file (e.g. to the API, which forwards it to Backblaze B2) and resolves to its
   *  public URL. Omit to show only the plain URL/path text field, with no file picker. */
  onUploadImage?: (file: File) => Promise<string>;
}

const TYPE_OPTIONS = (Object.keys(QUESTION_TYPE_LABEL) as ContentBankItemType[]).map((type) => ({
  value: type,
  label: QUESTION_TYPE_LABEL[type],
}));

const CONTEXT_KIND_OPTIONS = [
  { value: 'none', label: 'No context' },
  { value: 'text', label: 'Text or code' },
  { value: 'image', label: 'Image' },
];

const SCORE_OPTIONS = CRITICAL_THINKING_SCORE_TIERS.map((score) => ({
  value: String(score),
  label: String(score),
}));

/** Where a topic sits in the syllabus, found from the taxonomy tree. */
function locate(taxonomy: SyllabusTaxonomyDomain[], topicId: string | undefined) {
  for (const domain of taxonomy) {
    for (const section of domain.sections) {
      for (const subsection of section.subsections) {
        if (subsection.topics.some((topic) => topic.id === topicId)) {
          return { domain, section, subsection };
        }
      }
    }
  }
  return null;
}

/** The answer fields a type starts with when the admin switches to it; the wording, context,
 *  explanation and topic carry over. */
function withType(
  value: CreateContentBankItemInput,
  type: ContentBankItemType,
): CreateContentBankItemInput {
  const base: CreateContentBankItemInput = {
    question: value.question,
    context: value.context ?? null,
    topic: value.topic,
    topicId: value.topicId,
    status: value.status,
    aiExplanationText: value.aiExplanationText,
    type,
  };
  switch (type) {
    case 'multiple-choice':
      return { ...base, options: ['', ''], correctAnswer: '' };
    case 'short-answer':
      return { ...base, shortAnswer: { answers: [''] } };
    case 'description':
      return { ...base, description: { modelAnswerText: '' } };
    case 'critical-thinking':
      return {
        ...base,
        criticalThinking: { modelAnswerText: '' },
        criticalThinkingScore: CRITICAL_THINKING_SCORE_TIERS[0],
      };
  }
}

/**
 * @description The narrow form beside the editable question: where it sits in the syllabus, its
 * question type and (Critical Thinking only) its Score. Everything else is edited on the card.
 */
export function PreviewSettingsForm({
  value,
  taxonomy,
  onChange,
  typeLocked,
  onUploadImage,
}: PreviewSettingsFormProps): React.JSX.Element {
  const imageUpload = useImageUpload(
    onUploadImage ?? (() => Promise.reject(new Error('Image upload is not available here.'))),
  );
  const place = locate(taxonomy, value.topicId);
  const domain = place?.domain ?? taxonomy[0];
  const section = place?.section ?? domain?.sections[0];
  const subsection = place?.subsection ?? section?.subsections[0];

  const pickTopic = (topicId: string): void => {
    const name = subsection?.topics.find((topic) => topic.id === topicId)?.name ?? value.topic;
    onChange({ ...value, topicId, topic: name });
  };
  const pickSubsection = (id: string): void => {
    const next = section?.subsections.find((candidate) => candidate.id === id);
    const topic = next?.topics[0];
    if (topic) onChange({ ...value, topicId: topic.id, topic: topic.name });
  };
  const pickSection = (id: string): void => {
    const next = domain?.sections.find((candidate) => candidate.id === id);
    const topic = next?.subsections[0]?.topics[0];
    if (topic) onChange({ ...value, topicId: topic.id, topic: topic.name });
  };
  const pickDomain = (id: string): void => {
    const next = taxonomy.find((candidate) => candidate.id === id);
    const topic = next?.sections[0]?.subsections[0]?.topics[0];
    if (topic) onChange({ ...value, topicId: topic.id, topic: topic.name });
  };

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

  const field = (label: string, control: React.ReactNode): React.JSX.Element => (
    <label className="flex flex-col gap-1">
      <span className={PB_LABEL}>{label}</span>
      {control}
    </label>
  );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface p-4">
      <h3 className="text-sm font-bold text-pb-ink">Settings</h3>
      {field(
        'Context',
        <PbSelect
          aria-label="Context"
          size={38}
          value={contextKind}
          onChange={setContextKind}
          options={CONTEXT_KIND_OPTIONS}
        />,
      )}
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
          {onUploadImage ? (
            <div className="flex flex-col gap-1.5">
              <input
                aria-label="Upload image"
                type="file"
                accept={CONTENT_BANK_IMAGE_CONTENT_TYPES.join(',')}
                disabled={imageUpload.uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  void imageUpload.upload(file).then((url) => {
                    if (url) {
                      onChange({
                        ...value,
                        context: { ...value.context!, imageUrl: url } as PracticeItemContext,
                      });
                    }
                  });
                }}
                className="text-sm text-pb-ink"
              />
              {imageUpload.uploading ? <p className="text-xs text-pb-muted">Uploading…</p> : null}
              {imageUpload.error ? (
                <p className="text-xs text-pb-red-600">{imageUpload.error}</p>
              ) : null}
              {value.context.imageUrl ? (
                <img
                  src={value.context.imageUrl}
                  alt=""
                  className="max-h-32 w-auto self-start rounded-lg border border-pb-border object-contain"
                />
              ) : null}
            </div>
          ) : null}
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
      {contextKind !== 'none' ? (
        <p className="pl-3.5 text-xs text-pb-muted">Refer to it in the question as [Context].</p>
      ) : null}
      {field(
        'Domain',
        <PbSelect
          aria-label="Domain"
          size={38}
          value={domain?.id ?? ''}
          onChange={pickDomain}
          options={taxonomy.map((item) => ({ value: item.id, label: item.name }))}
        />,
      )}
      {field(
        'Section',
        <PbSelect
          aria-label="Section"
          size={38}
          value={section?.id ?? ''}
          onChange={pickSection}
          options={(domain?.sections ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />,
      )}
      {field(
        'Subsection',
        <PbSelect
          aria-label="Subsection"
          size={38}
          value={subsection?.id ?? ''}
          onChange={pickSubsection}
          options={(section?.subsections ?? []).map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />,
      )}
      {field(
        'Topic',
        <PbSelect
          aria-label="Topic"
          size={38}
          value={value.topicId ?? ''}
          onChange={pickTopic}
          options={(subsection?.topics ?? []).map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />,
      )}
      {field(
        'Question type',
        typeLocked ? (
          <span className="pl-3.5 text-sm text-pb-ink">{QUESTION_TYPE_LABEL[value.type]}</span>
        ) : (
          <PbSelect
            aria-label="Question type"
            size={38}
            value={value.type}
            onChange={(type) => onChange(withType(value, type as ContentBankItemType))}
            options={TYPE_OPTIONS}
          />
        ),
      )}
      {typeLocked ? (
        <p className="pl-3.5 text-xs text-pb-muted">
          A diagram or code question keeps its type. Change its practical settings in the Review
          queue.
        </p>
      ) : null}
      {value.type === 'critical-thinking' && value.criticalThinkingScore !== undefined
        ? field(
            'Score',
            <PbSelect
              aria-label="Score"
              size={38}
              value={String(value.criticalThinkingScore)}
              onChange={(score) => onChange({ ...value, criticalThinkingScore: Number(score) })}
              options={SCORE_OPTIONS}
            />,
          )
        : null}
    </div>
  );
}
