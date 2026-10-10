import type { KnowledgeMapOverview, StudyProfileRadar } from '@topsprep/types';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import {
  KNOWLEDGE_MAP_ENDPOINT,
  STUDY_PROFILE_RADAR_ENDPOINT,
} from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await authorizedFetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: { ...authHeader() },
    signal,
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as T;
}

/** @description The student's Knowledge Map — subject → section → topic mastery, own goal only. */
export function fetchKnowledgeMap(signal?: AbortSignal): Promise<KnowledgeMapOverview> {
  return getJson(KNOWLEDGE_MAP_ENDPOINT, signal);
}

/** @description The Study Profile Radar — current subject profile vs. baseline and last week. */
export function fetchStudyProfileRadar(signal?: AbortSignal): Promise<StudyProfileRadar> {
  return getJson(STUDY_PROFILE_RADAR_ENDPOINT, signal);
}
