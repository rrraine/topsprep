import type {
  PreAssessmentErrorCode,
  PreAssessmentResult,
  PreAssessmentReview,
  PreAssessmentView,
  SubmitPreAssessmentRequest,
} from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  PRE_ASSESSMENT_ENDPOINT,
  PRE_ASSESSMENT_REVIEW_ENDPOINT,
} from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

/** A failed pre-assessment request, with the API's error code when it sent one. */
export class PreAssessmentApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: PreAssessmentErrorCode | null,
    message: string,
  ) {
    super(message);
    this.name = 'PreAssessmentApiError';
  }
}

async function toApiError(response: Response): Promise<PreAssessmentApiError> {
  let code: PreAssessmentErrorCode | null = null;
  let message = `Pre-assessment request failed: ${response.status}`;
  try {
    const body = (await response.json()) as { code?: unknown; message?: unknown };
    if (typeof body.code === 'string') code = body.code as PreAssessmentErrorCode;
    if (typeof body.message === 'string') message = body.message;
  } catch {
    // Non-JSON error body — keep the generic message.
  }
  return new PreAssessmentApiError(response.status, code, message);
}

/** @description `GET /student/pre-assessment` — the saved result, or this student's questions. */
export async function fetchPreAssessment(signal?: AbortSignal): Promise<PreAssessmentView> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRE_ASSESSMENT_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as PreAssessmentView;
}

/** @description `GET /student/pre-assessment/review` — the score plus every question with the
 *  student's answer, the answer key and the explanation. 404 until it's taken. */
export async function fetchPreAssessmentReview(signal?: AbortSignal): Promise<PreAssessmentReview> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRE_ASSESSMENT_REVIEW_ENDPOINT}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as PreAssessmentReview;
}

/** @description `POST /student/pre-assessment` — graded and stored on the server. */
export async function submitPreAssessment(
  request: SubmitPreAssessmentRequest,
): Promise<PreAssessmentResult> {
  const response = await authorizedFetch(`${API_BASE_URL}${PRE_ASSESSMENT_ENDPOINT}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as PreAssessmentResult;
}
