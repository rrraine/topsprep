/**
 * Builds docs/question_bank/coding/test-cases/<ID>.json for every Coding item by running its
 * reference solution (coding/solutions/<ID>.py) on each of its 25 inputs (coding/inputs/<ID>.json).
 * Expected outputs are never typed by hand: whatever the reference solution prints is the answer,
 * so a fix to a solution or an input is just a re-run of this script.
 *
 * Output files use exactly the shape the Admin "Add Question" modal's test-case upload accepts
 * (a JSON array of `{ name, stdin, expectedOutput }`, see `parseTestCasesFile` in
 * packages/ui/src/components/content-bank/TestCasesUpload.tsx), so any of them can be re-uploaded
 * by hand.
 *
 * Usage (from the repo root; needs Python 3 on PATH, or set PYTHON=<path>):
 *   pnpm build:coding-test-cases
 *
 * The solutions must stay Python 3.8-compatible — Judge0 runs Python 3.8.1, which is what
 * students' Python submissions are graded on.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODING_TEST_CASE_COUNT } from '../../../packages/types/src/constants/coding-item.constant.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CODING_DIR = resolve(__dirname, '../coding');
const INPUTS_DIR = resolve(CODING_DIR, 'inputs');
const SOLUTIONS_DIR = resolve(CODING_DIR, 'solutions');
const TEST_CASES_DIR = resolve(CODING_DIR, 'test-cases');

const PYTHON = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
const RUN_TIMEOUT_MS = 5_000;

interface TestInput {
  name: string;
  stdin: string;
}

interface TestCase extends TestInput {
  expectedOutput: string;
}

/** Runs one solution on one input. Trailing whitespace is trimmed and line endings normalized —
 *  the same way the Execution module trims stdout before comparing. */
function runSolution(solutionPath: string, stdin: string): { output?: string; error?: string } {
  const result = spawnSync(PYTHON, [solutionPath], {
    input: stdin,
    encoding: 'utf8',
    timeout: RUN_TIMEOUT_MS,
  });
  if (result.error) return { error: result.error.message };
  if (result.status !== 0) {
    return { error: `exited with ${result.status}: ${result.stderr.trim().split('\n').pop()}` };
  }
  const output = result.stdout.replace(/\r\n/g, '\n').trimEnd();
  if (!output) return { error: 'printed nothing' };
  return { output };
}

function main(): void {
  mkdirSync(TEST_CASES_DIR, { recursive: true });
  const questionCodes = readdirSync(INPUTS_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.replace(/\.json$/, ''))
    .sort();

  const errors: string[] = [];
  let built = 0;
  for (const questionCode of questionCodes) {
    const inputs = JSON.parse(
      readFileSync(resolve(INPUTS_DIR, `${questionCode}.json`), 'utf8'),
    ) as TestInput[];
    if (inputs.length !== CODING_TEST_CASE_COUNT) {
      errors.push(
        `${questionCode}: expected ${CODING_TEST_CASE_COUNT} inputs, got ${inputs.length}`,
      );
      continue;
    }

    const solutionPath = resolve(SOLUTIONS_DIR, `${questionCode}.py`);
    const testCases: TestCase[] = [];
    for (const input of inputs) {
      const { output, error } = runSolution(solutionPath, input.stdin);
      if (error !== undefined || output === undefined) {
        errors.push(`${questionCode} / ${input.name}: ${error}`);
        continue;
      }
      testCases.push({ name: input.name, stdin: input.stdin, expectedOutput: output });
    }
    if (testCases.length !== CODING_TEST_CASE_COUNT) continue;

    writeFileSync(
      resolve(TEST_CASES_DIR, `${questionCode}.json`),
      `${JSON.stringify(testCases, null, 2)}\n`,
    );
    built++;
  }

  if (errors.length > 0) {
    console.error(`Found ${errors.length} problem(s):\n`);
    errors.forEach((error) => console.error(`  - ${error}`));
    process.exitCode = 1;
  }
  console.log(`Built ${built} of ${questionCodes.length} test-case files in ${TEST_CASES_DIR}.`);
}

main();
