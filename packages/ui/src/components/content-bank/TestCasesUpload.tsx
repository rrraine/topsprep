'use client';

import type { CodeTestCase } from '@topsprep/types';
import { CODING_TEST_CASE_COUNT } from '@topsprep/types';
import { useRef, useState } from 'react';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { UploadIcon } from '../icons/UploadIcon';
import { XCircleIcon } from '../icons/XCircleIcon';

function isTestCase(value: unknown): value is CodeTestCase {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.stdin === 'string' &&
    typeof record.expectedOutput === 'string' &&
    (record.name === undefined || typeof record.name === 'string')
  );
}

/**
 * @description Parses and validates an uploaded test-case JSON file: must be a JSON array of
 * exactly `CODING_TEST_CASE_COUNT` objects, each shaped like `CodeTestCase` (`stdin`,
 * `expectedOutput`, optional `name`). Throws an `Error` with a message suitable for direct
 * display on any failure — malformed JSON, wrong shape, or wrong count — rather than silently
 * accepting a partial/malformed set.
 */
export async function parseTestCasesFile(file: File): Promise<CodeTestCase[]> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t valid JSON.');
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Expected a JSON array of test cases.');
  }
  if (parsed.length !== CODING_TEST_CASE_COUNT) {
    throw new Error(`Expected exactly ${CODING_TEST_CASE_COUNT} test cases, got ${parsed.length}.`);
  }
  if (!parsed.every(isTestCase)) {
    throw new Error('Each test case needs a "stdin" and "expectedOutput" string.');
  }
  return parsed;
}

export interface TestCasesUploadProps {
  testCases: CodeTestCase[];
  onChange: (testCases: CodeTestCase[]) => void;
}

/**
 * @description JSON file upload for a Coding item's test cases — rejects anything that isn't a
 * JSON array of exactly `CODING_TEST_CASE_COUNT` `CodeTestCase`-shaped objects, surfacing the
 * rejection reason inline rather than silently accepting a partial/malformed set.
 */
export function TestCasesUpload({ testCases, onChange }: TestCasesUploadProps): React.JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File): Promise<void> {
    try {
      const parsed = await parseTestCasesFile(file);
      setError(null);
      onChange(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-pb-ink">
        Test Cases (JSON file, exactly {CODING_TEST_CASE_COUNT})
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="pb-hit flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-4 text-xs font-semibold text-pb-ink transition-[background-color] duration-200 hover:bg-pb-surface-3"
        >
          <UploadIcon className="size-3.5" />
          Upload JSON
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
            event.target.value = '';
          }}
        />
        {testCases.length > 0 && !error ? (
          <span className="flex items-center gap-1.5 text-xs font-medium text-pb-green-700">
            <CheckCircleIcon className="size-3.5" />
            {testCases.length} test cases loaded
          </span>
        ) : null}
      </div>
      {error ? (
        <span className="flex items-start gap-1.5 text-xs text-pb-red-600">
          <XCircleIcon className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </span>
      ) : null}
    </div>
  );
}
