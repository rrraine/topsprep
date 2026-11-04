import type {
  LibraryDomain,
  LibraryOverview,
  LibraryQuestion,
  LibraryQuestionType,
  LibrarySection,
  LibrarySubtopic,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { LIBRARY_OVERVIEW_ENDPOINT } from '../app/constants/library.constant';
import { numberOrNull } from './parse-utils';
import { API_BASE_URL } from './env';

const VALID_QUESTION_TYPES = new Set<LibraryQuestionType>([
  'multiple-choice',
  'short-answer',
  'description',
  'critical-thinking',
]);
const VALID_LAST_RESULTS = new Set<LibraryQuestion['lastResult']>(['none', 'correct', 'wrong']);

function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * @description Type guard + narrow for one question. A malformed entry is dropped rather than
 * partially rendered, same reasoning as `isValidRecentSession` in `practice-api.ts`.
 */
function mapQuestion(value: unknown): LibraryQuestion | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<Record<keyof LibraryQuestion, unknown>>;
  if (typeof raw.id !== 'string' || typeof raw.type !== 'string') return null;
  if (!VALID_QUESTION_TYPES.has(raw.type as LibraryQuestionType)) return null;

  return {
    id: raw.id,
    num: stringOrEmpty(raw.num),
    type: raw.type as LibraryQuestionType,
    text: stringOrEmpty(raw.text),
    lastResult: VALID_LAST_RESULTS.has(raw.lastResult as LibraryQuestion['lastResult'])
      ? (raw.lastResult as LibraryQuestion['lastResult'])
      : 'none',
  };
}

function mapSubtopic(value: unknown): LibrarySubtopic | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<Record<keyof LibrarySubtopic, unknown>>;
  if (typeof raw.id !== 'string') return null;

  return {
    id: raw.id,
    num: stringOrEmpty(raw.num),
    name: stringOrEmpty(raw.name),
    desc: stringOrEmpty(raw.desc),
    pct: numberOrNull(raw.pct),
    questions: Array.isArray(raw.questions)
      ? raw.questions
          .map(mapQuestion)
          .filter((question): question is LibraryQuestion => question !== null)
      : [],
  };
}

function mapSection(value: unknown): LibrarySection | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<Record<keyof LibrarySection, unknown>>;
  if (typeof raw.id !== 'string') return null;

  return {
    id: raw.id,
    num: stringOrEmpty(raw.num),
    name: stringOrEmpty(raw.name),
    desc: stringOrEmpty(raw.desc),
    pct: numberOrNull(raw.pct),
    subtopics: Array.isArray(raw.subtopics)
      ? raw.subtopics
          .map(mapSubtopic)
          .filter((subtopic): subtopic is LibrarySubtopic => subtopic !== null)
      : [],
  };
}

function mapDomain(value: unknown): LibraryDomain | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<Record<keyof LibraryDomain, unknown>>;
  if (typeof raw.code !== 'string') return null;

  return {
    code: raw.code,
    name: stringOrEmpty(raw.name),
    pct: numberOrNull(raw.pct),
    sections: Array.isArray(raw.sections)
      ? raw.sections
          .map(mapSection)
          .filter((section): section is LibrarySection => section !== null)
      : [],
  };
}

/** The empty overview the Library page renders before its first fetch resolves, and on error. */
export const EMPTY_LIBRARY_OVERVIEW: LibraryOverview = { domains: [] };

/**
 * @description Narrows an unknown JSON value to a typed `LibraryOverview`, dropping any
 * malformed domain/section/subtopic/question rather than rendering it partially.
 * @param raw - The parsed JSON body of the Library overview response.
 */
function mapLibraryOverviewResponse(raw: unknown): LibraryOverview {
  const body = (raw ?? {}) as Partial<LibraryOverview>;
  return {
    domains: Array.isArray(body.domains)
      ? body.domains.map(mapDomain).filter((domain): domain is LibraryDomain => domain !== null)
      : [],
  };
}

/**
 * @description Fetches the whole published question bank (Standards §6.16's Domain → Section →
 * Subtopic → Question tree) with this student's own mastery and last-result overlaid. Never
 * throws on a missing/malformed payload — callers get a fully-shaped `LibraryOverview` with an
 * empty `domains` array. Still throws on a network failure or non-OK response.
 * @param signal - Optional `AbortSignal` to cancel the request, e.g. on component unmount.
 */
export async function fetchLibraryOverview(signal?: AbortSignal): Promise<LibraryOverview> {
  const response = await authorizedFetch(`${API_BASE_URL}${LIBRARY_OVERVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch library overview: ${response.status}`);
  }

  const body: unknown = await response.json();
  return mapLibraryOverviewResponse(body);
}
