'use client';

import type {
  ContentBankDifficulty,
  ContentBankItemType,
  ContentBankStatus,
  CreateContentBankItemInput,
  LeniencyLevel,
  PerformanceSubtype,
  PracticeMcqOption,
} from '@topsprep/types';
import {
  MAX_CRITICAL_THINKING_TOTAL_SCORE,
  MIN_CRITICAL_THINKING_TOTAL_SCORE,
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
  'critical-thinking',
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

const STATUS_BADGE_CLASSES: Record<ContentBankStatus, string> = {
  published: 'bg-[#eff6ff] text-[#1e40af]',
  'under-review': 'bg-[#fffbeb] text-[#92400e]',
  draft: 'bg-[#f3f4f6] text-[#6a7282]',
};

/** In-cell separator for the `options` column — commas are already the CSV delimiter. */
const OPTION_SEPARATOR = '|';

const TEMPLATE_CSV = [
  'question,topic,type,performanceSubtype,difficulty,status,options,correctAnswer,modelAnswer,explanation,scenario,leniencyLevel',
  '"Which data structure uses FIFO order?","Data Structures & Algo",multiple-choice,,easy,published,"Stack|Queue|Tree|Graph",Queue,,"A queue processes elements in first-in, first-out order.",,',
  '"Recommend how a bakery should respond to a supplier that keeps delivering late.","IT Business Fundamentals",performance,case-analysis,medium,under-review,,,"Identify the root cause, compare switching vs. renegotiating, and recommend one with its trade-offs.",,',
  '"Explain how you would design a rate limiter for a public API.","Software Engineering",description,,hard,under-review,,,,"A token-bucket or sliding-window design that rejects requests once a per-client quota is exceeded, with clear tradeoffs on burst tolerance.","A public API is receiving abusive traffic from a small number of clients.",standard',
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
 */
function buildRowResult(rowNumber: number, raw: Record<string, string>): ParsedRow {
  const errors: string[] = [];
  const question = raw.question ?? '';
  const topic = raw.topic ?? '';
  const typeRaw = (raw.type ?? '').toLowerCase();
  const difficultyRaw = (raw.difficulty ?? '').toLowerCase();
  const status = normalizeStatus(raw.status ?? '');

  if (!question) errors.push('Missing question');
  if (!topic) errors.push('Missing topic');

  const type = VALID_TYPES.includes(typeRaw as ContentBankItemType)
    ? (typeRaw as ContentBankItemType)
    : null;
  if (!type) {
    errors.push(
      `Invalid type "${raw.type ?? ''}" — expected multiple-choice, short-answer, description, critical-thinking, or performance`,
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
      description: { leniencyLevel },
    };
  } else if (type === 'critical-thinking') {
    // Same model-answer reasoning as Description, plus an admin-adjustable Total Score instead
    // of Description's fixed amount.
    if (!(raw.explanation ?? '').trim())
      errors.push('Missing explanation (used as the model answer)');
    const leniencyRaw = (raw.leniencylevel ?? '').trim().toLowerCase();
    const leniencyLevel = VALID_LENIENCY_LEVELS.includes(leniencyRaw as LeniencyLevel)
      ? (leniencyRaw as LeniencyLevel)
      : DEFAULT_LENIENCY_LEVEL;
    const totalScoreRaw = Number((raw.totalscore ?? '').trim());
    const totalScore =
      Number.isFinite(totalScoreRaw) &&
      totalScoreRaw >= MIN_CRITICAL_THINKING_TOTAL_SCORE &&
      totalScoreRaw <= MAX_CRITICAL_THINKING_TOTAL_SCORE
        ? totalScoreRaw
        : MIN_CRITICAL_THINKING_TOTAL_SCORE;
    typeSpecific = {
      criticalThinking: { leniencyLevel, totalScore },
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
          modelAnswer,
          rubric: { gradingLevel: 'standard', maxPoints: 10, criteria: [] },
        },
      };
    }
  }

  // `scenario` is the CSV column name (unchanged, for backwards-compatible templates); it now
  // maps to the shared `context` field (`PracticeItemContext`'s `'text'` variant) rather than a
  // per-type scenario.
  const scenarioText = (raw.scenario ?? '').trim();

  const input: CreateContentBankItemInput | null =
    errors.length === 0 && type && difficulty
      ? {
          question,
          topic,
          type,
          difficulty,
          status,
          explanation: raw.explanation ?? '',
          context: scenarioText.length > 0 ? { type: 'text', markdown: scenarioText } : null,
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
}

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
}: ImportCsvModalProps): React.JSX.Element {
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
      setRows(records.map((record, index) => buildRowResult(index + 1, record)));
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
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      panelClassName="flex max-h-[85vh] w-full max-w-[720px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-[#f3f4f6] px-6 py-4">
        <div>
          <p className="font-heading text-sm font-semibold text-[#101828]">
            Import Questions from CSV
          </p>
          <p className="pt-0.5 text-xs text-[#99a1af]">
            For Mock Exam, Practice, or Zen Mode questions. Rows without a status default to Under
            Review.
          </p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="flex size-6 shrink-0 items-center justify-center rounded text-[#99a1af] hover:bg-[#f3f4f6]"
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
                isDragging ? 'border-[#f5b731] bg-[#fef9eb]' : 'border-[#e5e7eb]'
              }`}
            >
              <UploadIcon className="size-6 text-[#99a1af]" />
              <p className="text-sm text-[#4a5565]">
                Drag a CSV file here, or{' '}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="font-semibold text-[#c9940a] hover:underline"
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

            {parseError ? <p className="text-xs text-[#ef4444]">{parseError}</p> : null}

            <div className="rounded-lg bg-[#f9fafb] p-4 text-xs text-[#6a7282]">
              <p className="flex items-center gap-1.5 font-semibold text-[#4a5565]">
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
                  <span className="font-semibold">status</span> is optional (draft / under-review /
                  published) — blank or unrecognized values default to Under Review
                </li>
                <li>
                  <span className="font-semibold">explanation</span> is optional for every type
                  except description, where it doubles as the model answer
                </li>
              </ul>
              <button
                type="button"
                onClick={downloadTemplate}
                className="mt-3 font-semibold text-[#c9940a] hover:underline"
              >
                Download a starter template →
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-[#4a5565]">
                <DocumentIcon className="size-3.5 text-[#99a1af]" />
                <span className="font-medium">{fileName}</span>
                <button
                  type="button"
                  onClick={reset}
                  className="font-semibold text-[#c9940a] hover:underline"
                >
                  Choose a different file
                </button>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 font-semibold text-[#16a34a]">
                  <CheckCircleIcon className="size-3.5" />
                  {validRows.length} ready
                </span>
                {invalidRows.length > 0 ? (
                  <span className="flex items-center gap-1 font-semibold text-[#ef4444]">
                    <WarningIcon className="size-3.5" />
                    {invalidRows.length} need attention
                  </span>
                ) : null}
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#e5e7eb]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#f9fafb]">
                  <tr className="text-[11px] font-semibold text-[#6a7282] uppercase">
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
                    <tr key={row.rowNumber} className="border-t border-[#f3f4f6] align-top">
                      <td className="px-3 py-2 text-[#99a1af]">{row.rowNumber}</td>
                      <td className="max-w-[220px] px-3 py-2 text-[#1e2939]">
                        <p className="line-clamp-2">{row.question || '—'}</p>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-[#6a7282]">
                        {row.typeLabel}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-[#6a7282]">
                        {row.difficultyLabel}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASSES[row.status]}`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {row.input ? (
                          <span className="flex items-center gap-1 font-medium text-[#16a34a]">
                            <CheckCircleIcon className="size-3.5 shrink-0" />
                            Ready
                          </span>
                        ) : (
                          <span className="flex items-start gap-1 text-[#ef4444]">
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

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#f3f4f6] px-6 py-4">
        <button
          type="button"
          onClick={handleClose}
          disabled={isSubmitting}
          className="rounded-lg border border-[#e5e7eb] px-4 py-2 text-sm text-[#4a5565] hover:bg-[#f9fafb] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={validRows.length === 0 || isSubmitting}
          className="rounded-lg bg-[#f5b731] px-4 py-2 text-sm font-medium text-[#101828] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting
            ? 'Importing…'
            : `Import ${validRows.length || ''} Question${validRows.length === 1 ? '' : 's'}`.trim()}
        </button>
      </div>
    </Modal>
  );
}
