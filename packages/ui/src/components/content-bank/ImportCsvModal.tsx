'use client';

import type {
  ContentBankDifficulty,
  ContentBankItemOrigin,
  ContentBankItemType,
  ContentBankStatus,
  CreateContentBankItemInput,
  LeniencyLevel,
  PerformanceSubtype,
  PracticeMcqOption,
} from '@topsprep/types';
import { useRef, useState } from 'react';
import { parseCsvRecords } from '../../lib/csv';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { DocumentIcon } from '../icons/DocumentIcon';
import { UploadIcon } from '../icons/UploadIcon';
import { WarningIcon } from '../icons/WarningIcon';
import { XCircleIcon } from '../icons/XCircleIcon';
import { XIcon } from '../icons/XIcon';
import { Modal } from '../Modal';
import { MAX_OPTIONS, optionLetterAt } from './mcq-options.constant';
import { useToast } from '../toast/ToastProvider';

const VALID_TYPES: ContentBankItemType[] = [
  'multiple-choice',
  'short-answer',
  'description',
  'performance',
];
const VALID_DIFFICULTIES: ContentBankDifficulty[] = ['easy', 'medium', 'hard'];
const VALID_STATUSES: ContentBankStatus[] = ['draft', 'under-review', 'published'];
const DEFAULT_STATUS: ContentBankStatus = 'under-review';
const VALID_LENIENCY_LEVELS: LeniencyLevel[] = ['lenient', 'standard', 'strict'];
const DEFAULT_LENIENCY_LEVEL: LeniencyLevel = 'standard';
// Accepts the admin form's own casing ("UML_DIAGRAM") as well as a friendlier hyphenated cell
// ("uml-diagram") — same tolerance `normalizeStatus` gives the status column.
const PERFORMANCE_SUBTYPE_ALIASES: Record<string, PerformanceSubtype> = {
  coding: 'CODING',
  'uml-diagram': 'UML_DIAGRAM',
  uml_diagram: 'UML_DIAGRAM',
  'uml/diagram': 'UML_DIAGRAM',
  'case-analysis': 'CASE_ANALYSIS',
  case_analysis: 'CASE_ANALYSIS',
};

/** `origin` cells that mean "AI wrote or helped write this" (case-insensitive). Blank or anything
 *  else is human-authored. */
const AI_ORIGIN_VALUES = ['ai', 'ai-drafted', 'ai_drafted', 'ai-assisted', 'yes', 'true'];

const STATUS_LABEL: Record<ContentBankStatus, string> = {
  draft: 'Draft',
  'under-review': 'Under review',
  published: 'Published',
};

const STATUS_BADGE_CLASSES: Record<ContentBankStatus, string> = {
  published: 'bg-pb-green-100 text-pb-green-700',
  'under-review': 'bg-pb-surface-3 text-pb-ink',
  draft: 'bg-pb-surface-3 text-pb-muted',
};

/** In-cell separator for the `options` column — commas are already the CSV delimiter. */
const OPTION_SEPARATOR = '|';

const TEMPLATE_CSV = [
  'question,topic,type,performanceSubtype,difficulty,status,options,correctAnswer,modelAnswer,explanation,scenario,leniencyLevel,origin',
  '"Which data structure uses FIFO order?","Data Structures & Algo",multiple-choice,,easy,published,"Stack|Queue|Tree|Graph",Queue,,"A queue processes elements in first-in, first-out order.",,,',
  '"Recommend how a bakery should respond to a supplier that keeps delivering late.","IT Business Fundamentals",performance,case-analysis,medium,under-review,,,"Identify the root cause, compare switching vs. renegotiating, and recommend one with its trade-offs.",,,,ai',
  '"Explain how you would design a rate limiter for a public API.","Software Engineering",description,,hard,under-review,,,,"A token-bucket or sliding-window design that rejects requests once a per-client quota is exceeded, with clear tradeoffs on burst tolerance.","A public API is receiving abusive traffic from a small number of clients.",standard,',
].join('\n');

/** @description Maps a raw `status` cell to a `ContentBankStatus`, tolerating spaces/underscores in place of the hyphen (`"Under Review"`, `under_review`); falls back to `DEFAULT_STATUS` when blank or unrecognized. */
function normalizeStatus(raw: string): ContentBankStatus {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  return VALID_STATUSES.includes(normalized as ContentBankStatus)
    ? (normalized as ContentBankStatus)
    : DEFAULT_STATUS;
}

interface ParsedRow {
  rowNumber: number;
  input: CreateContentBankItemInput | null;
  errors: string[];
  question: string;
  topic: string;
  typeLabel: string;
  difficultyLabel: string;
  status: ContentBankStatus;
  /** Set when the file's status isn't one this author may use and the row was moved, e.g.
   *  "Published isn't available to you, so it imports as Under review." */
  statusNote: string | null;
  origin: ContentBankItemOrigin;
}

/**
 * @description Validates one CSV record against the same fields the Add Question modal collects,
 * and builds the `CreateContentBankItemInput` the row represents — or `null` plus a list of
 * `errors` when it doesn't have enough to import. `status` is optional and behaves exactly like
 * the Add Question modal's own Status field (the admin picks it directly, same as authoring one
 * question at a time) — it defaults to Under Review when the column is missing or unrecognized,
 * but a row can just as validly come in Published or Draft.
 * @param rowNumber - 1-based row number as shown to the admin (row 1 is the first data row, after
 * the header).
 * @param raw - The record's normalized-header fields, from `parseCsvRecords`.
 * @param allowedStatuses - Statuses this author may use. A row asking for another one (Published,
 * for an Admin reviewer) imports as Under review, or the first allowed status, with a note.
 */
function buildRowResult(
  rowNumber: number,
  raw: Record<string, string>,
  allowedStatuses: ContentBankStatus[],
): ParsedRow {
  const errors: string[] = [];
  const question = raw.question ?? '';
  const topic = raw.topic ?? '';
  const typeRaw = (raw.type ?? '').toLowerCase();
  const difficultyRaw = (raw.difficulty ?? '').toLowerCase();
  const requestedStatus = normalizeStatus(raw.status ?? '');
  const fallbackStatus: ContentBankStatus = allowedStatuses.includes('under-review')
    ? 'under-review'
    : (allowedStatuses[0] ?? DEFAULT_STATUS);
  const status = allowedStatuses.includes(requestedStatus) ? requestedStatus : fallbackStatus;
  const statusNote =
    status === requestedStatus
      ? null
      : `${STATUS_LABEL[requestedStatus]} isn't available to you, so it imports as ${STATUS_LABEL[status]}.`;
  const origin: ContentBankItemOrigin = AI_ORIGIN_VALUES.includes(
    (raw.origin ?? '').trim().toLowerCase(),
  )
    ? 'ai-drafted'
    : 'human-authored';

  if (!question) errors.push('Missing question');
  if (!topic) errors.push('Missing topic');

  const type = VALID_TYPES.includes(typeRaw as ContentBankItemType)
    ? (typeRaw as ContentBankItemType)
    : null;
  if (!type) {
    errors.push(
      `Invalid type "${raw.type ?? ''}" — expected multiple-choice, short-answer, description, or performance`,
    );
  }

  const difficulty = VALID_DIFFICULTIES.includes(difficultyRaw as ContentBankDifficulty)
    ? (difficultyRaw as ContentBankDifficulty)
    : null;
  if (!difficulty) {
    errors.push(`Invalid difficulty "${raw.difficulty ?? ''}" — expected easy, medium, or hard`);
  }

  let typeSpecific: Partial<CreateContentBankItemInput> = {};
  if (type === 'multiple-choice') {
    const optionTexts = (raw.options ?? '')
      .split(OPTION_SEPARATOR)
      .map((option) => option.trim())
      .filter((option) => option.length > 0)
      .slice(0, MAX_OPTIONS);
    const options: PracticeMcqOption[] = optionTexts.map((text, index) => ({
      id: optionLetterAt(index),
      text,
    }));
    const correctAnswerText = (raw.correctanswer ?? '').trim();
    const correctOption = options.find((option) => option.text === correctAnswerText);
    if (options.length < 2)
      errors.push(`Needs at least 2 options (separate with "${OPTION_SEPARATOR}")`);
    if (!correctAnswerText) errors.push('Missing correct answer');
    else if (!correctOption) errors.push('Correct answer must match one of the options exactly');
    typeSpecific = { options, correctAnswer: correctOption?.id ?? '' };
  } else if (type === 'short-answer') {
    // Identification's nested structure (model answers + aliases) doesn't fit a flat CSV row.
    // Written has nothing nested (graded like Description, against `explanation`) but there's no
    // per-subtype branching here yet — both subtypes route through Add Question instead for now.
    errors.push('Short Answer isn’t importable via CSV yet — use Add Question instead');
  } else if (type === 'description') {
    // `explanation` doubles as the model answer here, unlike other types where it's optional
    // supplementary feedback — an empty one would leave nothing for grading to compare against.
    if (!(raw.explanation ?? '').trim())
      errors.push('Missing explanation (used as the model answer)');
    const leniencyRaw = (raw.leniencylevel ?? '').trim().toLowerCase();
    const leniencyLevel = VALID_LENIENCY_LEVELS.includes(leniencyRaw as LeniencyLevel)
      ? (leniencyRaw as LeniencyLevel)
      : DEFAULT_LENIENCY_LEVEL;
    typeSpecific = {
      description: { scenario: raw.scenario?.trim() || null, leniencyLevel },
    };
  } else if (type === 'performance') {
    const subtypeRaw = (raw.performancesubtype ?? '').trim().toLowerCase();
    const subtype = PERFORMANCE_SUBTYPE_ALIASES[subtypeRaw];
    if (!subtype) {
      errors.push(
        `Invalid performanceSubtype "${raw.performancesubtype ?? ''}" — expected coding, uml-diagram, or case-analysis`,
      );
    } else if (subtype === 'CODING') {
      // Test cases are a 25-entry JSON file upload in the Add Question form, not a flat CSV cell
      // — author these through Add Question instead.
      errors.push('Coding isn’t importable via CSV yet — use Add Question instead');
    } else if (subtype === 'UML_DIAGRAM') {
      // Needs a reference diagram file (draw.io XML or Mermaid), which a CSV cell can't hold.
      errors.push('UML/Diagram needs a reference diagram file — use Add Question instead');
    } else {
      const modelAnswer = raw.modelanswer ?? '';
      if (!modelAnswer) errors.push('Missing model answer');
      typeSpecific = {
        performance: {
          subtype,
          scenario: raw.scenario?.trim() || null,
          modelAnswer,
          rubric: { gradingLevel: 'standard', maxPoints: 10, criteria: [] },
        },
      };
    }
  }

  const input: CreateContentBankItemInput | null =
    errors.length === 0 && type && difficulty
      ? {
          question,
          topic,
          type,
          difficulty,
          status,
          origin,
          explanation: raw.explanation ?? '',
          ...typeSpecific,
        }
      : null;

  return {
    rowNumber,
    input,
    errors,
    question,
    topic,
    typeLabel: raw.type ?? '—',
    difficultyLabel: raw.difficulty ?? '—',
    status,
    statusNote,
    origin,
  };
}

/** @description Triggers a browser download of `TEMPLATE_CSV` — no server round trip needed. */
function downloadTemplate(): void {
  const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'content-bank-import-template.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export interface ImportCsvModalProps {
  open: boolean;
  onClose: () => void;
  /** Called with every row that parsed successfully — the caller owns submitting each one and
   * reporting the outcome (toast, refetch, etc). */
  onImport: (inputs: CreateContentBankItemInput[]) => Promise<void>;
  /** Statuses this author may import as. Defaults to all three; the Admin reviewer gets Draft and
   *  Under review, so a `published` row imports as Under review instead. */
  allowedStatuses?: ContentBankStatus[];
}

const ALL_STATUSES: ContentBankStatus[] = ['draft', 'under-review', 'published'];

/**
 * @description The Content Bank CSV import modal: a drag-and-drop/browse dropzone, a downloadable
 * template, and — once a file is chosen — a per-row validation preview (question/topic/type/
 * difficulty/status plus a reason for any row that can't be imported) before anything is
 * submitted. A row's `status` comes straight from the file (defaulting to Under Review when left
 * blank) — the same free choice the Add Question modal already gives one question at a time, not
 * a forced review gate. Submission itself is the caller's responsibility via `onImport`; this
 * component only parses, validates, and previews, and toasts its own file-level problems (unread
 * file, empty file) since those never reach the caller.
 * @param props - Open state, close handler, and the import handler for valid rows.
 */
export function ImportCsvModal({
  open,
  onClose,
  onImport,
  allowedStatuses = ALL_STATUSES,
}: ImportCsvModalProps): React.JSX.Element {
  const canPublish = allowedStatuses.includes('published');
  const toast = useToast();
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validRows = rows.filter((row) => row.input !== null);
  const invalidRows = rows.filter((row) => row.input === null);

  function reset(): void {
    setFileName(null);
    setRows([]);
    setIsDragging(false);
    setIsSubmitting(false);
    setParseError(null);
  }

  function handleClose(): void {
    if (isSubmitting) return;
    reset();
    onClose();
  }

  async function handleFile(file: File): Promise<void> {
    setParseError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const records = parseCsvRecords(text);
      if (records.length === 0) {
        setRows([]);
        const message = 'This file has no data rows to import.';
        setParseError(message);
        toast.warning(message);
        return;
      }
      setRows(records.map((record, index) => buildRowResult(index + 1, record, allowedStatuses)));
    } catch {
      setRows([]);
      const message = "Couldn't read that file — make sure it's a plain CSV export.";
      setParseError(message);
      toast.error(message);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void handleFile(file);
  }

  async function handleSubmit(): Promise<void> {
    if (validRows.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onImport(validRows.map((row) => row.input!));
      reset();
      onClose();
    } catch {
      // The caller reports the failure; keep the file and preview so the admin can retry.
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      panelClassName="flex max-h-[85vh] w-full max-w-[720px] flex-col overflow-hidden rounded-[24px] border border-pb-border bg-pb-surface shadow-pb-modal"
      backdropClassName="bg-[rgba(var(--pb-shade),0.32)]"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-pb-divider px-6 py-5">
        <div>
          <h2 className="text-[17px] font-bold text-pb-ink">Import questions from CSV</h2>
          <p className="pt-0.5 text-xs text-pb-muted">
            For Mock Exam, Practice, or Zen Mode questions. Rows without a status default to Under
            review.
            {canPublish
              ? ''
              : ' Published rows import as Under review, for a second person to approve.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="pb-hit flex size-8 shrink-0 items-center justify-center rounded-full text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {rows.length === 0 ? (
          <>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging ? 'border-pb-green-700 bg-pb-green-50' : 'border-pb-border-strong'
              }`}
            >
              <UploadIcon className="size-6 text-pb-muted" />
              <p className="text-sm text-pb-muted">
                Drag a CSV file here, or{' '}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="font-semibold text-pb-green-700 hover:underline"
                >
                  browse files
                </button>
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleFile(file);
                  event.target.value = '';
                }}
              />
            </div>

            {parseError ? <p className="text-xs text-pb-red-600">{parseError}</p> : null}

            <div className="rounded-2xl border border-pb-border bg-pb-surface p-4 text-xs text-pb-muted">
              <p className="flex items-center gap-1.5 font-semibold text-pb-muted">
                <DocumentIcon className="size-3.5" />
                No required format yet — this mirrors the Add Question form's fields:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <span className="font-semibold">question, topic, type, difficulty</span> — all
                  required (type: multiple-choice / short-answer / description / performance;
                  difficulty: easy / medium / hard)
                </li>
                <li>
                  Multiple choice also needs <span className="font-semibold">options</span>{' '}
                  (separate choices with &quot;{OPTION_SEPARATOR}&quot;) and{' '}
                  <span className="font-semibold">correctAnswer</span>
                </li>
                <li>
                  Performance also needs <span className="font-semibold">performanceSubtype</span>{' '}
                  (coding / uml-diagram / case-analysis). Case Analysis also needs a{' '}
                  <span className="font-semibold">modelAnswer</span> — rubric criteria aren&apos;t
                  importable yet, so add those after import
                </li>
                <li>
                  <span className="font-semibold">short-answer</span> and{' '}
                  <span className="font-semibold">performance</span> rows with performanceSubtype{' '}
                  <span className="font-semibold">coding</span> or{' '}
                  <span className="font-semibold">uml-diagram</span> aren&apos;t importable via CSV
                  yet (nested model answers, a 25-case test JSON, or a reference diagram file
                  don&apos;t fit a flat row) — use Add Question instead
                </li>
                <li>
                  <span className="font-semibold">description</span> needs{' '}
                  <span className="font-semibold">explanation</span> (used as the model answer) and
                  optionally <span className="font-semibold">scenario</span> and{' '}
                  <span className="font-semibold">leniencyLevel</span> (lenient / standard / strict
                  — defaults to standard)
                </li>
                <li>
                  <span className="font-semibold">status</span> is optional (
                  {allowedStatuses.join(' / ')}) — blank or unrecognized values default to Under
                  review
                  {canPublish ? null : ', and published rows import as Under review'}
                </li>
                <li>
                  <span className="font-semibold">origin</span> is optional: write{' '}
                  <span className="font-semibold">ai</span> if AI wrote or helped write the
                  question, so it&apos;s tagged AI-drafted for reviewers. Blank means written by a
                  person
                </li>
                <li>
                  <span className="font-semibold">explanation</span> is optional for every type
                  except description, where it doubles as the model answer
                </li>
              </ul>
              <button
                type="button"
                onClick={downloadTemplate}
                className="mt-3 font-semibold text-pb-green-700 hover:underline"
              >
                Download a starter template →
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-pb-muted">
                <DocumentIcon className="size-3.5 text-pb-muted" />
                <span className="font-medium">{fileName}</span>
                <button
                  type="button"
                  onClick={reset}
                  className="font-semibold text-pb-green-700 hover:underline"
                >
                  Choose a different file
                </button>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 font-semibold text-pb-green-700">
                  <CheckCircleIcon className="size-3.5" />
                  {validRows.length} ready
                </span>
                {invalidRows.length > 0 ? (
                  <span className="flex items-center gap-1 font-semibold text-pb-red-600">
                    <WarningIcon className="size-3.5" />
                    {invalidRows.length} need attention
                  </span>
                ) : null}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-pb-border-strong">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-pb-surface-2">
                  <tr className="text-[11px] font-semibold text-pb-muted uppercase">
                    <th className="w-10 px-3 py-2">Row</th>
                    <th className="px-3 py-2">Question</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Difficulty</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.rowNumber} className="border-t border-pb-border align-top">
                      <td className="px-3 py-2 text-pb-muted">{row.rowNumber}</td>
                      <td className="max-w-[220px] px-3 py-2 text-pb-ink">
                        <p className="line-clamp-2">{row.question || '—'}</p>
                        {row.origin === 'ai-drafted' ? (
                          <span className="mt-1 inline-block rounded-full bg-pb-red-50 px-2 py-0.5 text-[10px] font-semibold text-pb-red-700">
                            AI-drafted
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-pb-muted">{row.typeLabel}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-pb-muted">
                        {row.difficultyLabel}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${STATUS_BADGE_CLASSES[row.status]}`}
                        >
                          {STATUS_LABEL[row.status]}
                        </span>
                        {row.statusNote ? (
                          <p className="mt-1 max-w-[160px] text-[11px] text-pb-muted">
                            {row.statusNote}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        {row.input ? (
                          <span className="flex items-center gap-1 font-medium text-pb-green-700">
                            <CheckCircleIcon className="size-3.5 shrink-0" />
                            Ready
                          </span>
                        ) : (
                          <span className="flex items-start gap-1 text-pb-red-600">
                            <XCircleIcon className="mt-0.5 size-3.5 shrink-0" />
                            <span>{row.errors.join('; ')}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-pb-divider px-6 py-4">
        <button
          type="button"
          onClick={handleClose}
          disabled={isSubmitting}
          className="pb-hit rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-[18px] py-2.5 text-sm font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={validRows.length === 0 || isSubmitting}
          className="pb-hit rounded-full border-[1.5px] border-pb-ink bg-pb-ink px-[18px] py-2.5 text-sm font-semibold text-pb-surface transition-[background-color] duration-200 hover:bg-pb-ink-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting
            ? 'Importing…'
            : `Import ${validRows.length || ''} Question${validRows.length === 1 ? '' : 's'}`.trim()}
        </button>
      </div>
    </Modal>
  );
}
