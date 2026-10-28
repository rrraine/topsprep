'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  type UseQueryResult,
  type InfiniteData,
} from '@tanstack/react-query';
import type {
  CreateContentBankItemInput,
  QuestionBankActivityKind,
  QuestionBankActivityPage,
  QuestionBankActivitySummary,
  ReviewPerson,
  ReviewQueueListResponse,
  ReviewQueueView,
} from '@topsprep/types';
import { ACTIVITY_PAGE_SIZE } from '../../app/constants/review-queue.constant';
import {
  approveReviewItem,
  fetchActivity,
  fetchActivityPeople,
  fetchActivitySummary,
  fetchReviewQueue,
  rejectReviewItem,
  submitReviewItem,
  updateReviewItem,
} from '../review-queue-api';

const QUEUE_KEY = ['review-queue'] as const;
const ACTIVITY_KEY = ['question-bank-activity'] as const;

/** @description One of the Review queue's lists, with every list's count for the tab labels. */
export function useReviewQueue(view: ReviewQueueView): UseQueryResult<ReviewQueueListResponse> {
  return useQuery({
    queryKey: [...QUEUE_KEY, view],
    queryFn: () => fetchReviewQueue(view),
    placeholderData: (previous) => previous,
  });
}

/** @description This week's activity numbers and who did what. */
export function useActivitySummary(): UseQueryResult<QuestionBankActivitySummary> {
  return useQuery({ queryKey: [...ACTIVITY_KEY, 'summary'], queryFn: fetchActivitySummary });
}

/** @description Everyone who can appear in the history, for its person filter. */
export function useActivityPeople(): UseQueryResult<ReviewPerson[]> {
  return useQuery({
    queryKey: [...ACTIVITY_KEY, 'people'],
    queryFn: fetchActivityPeople,
    staleTime: Infinity,
  });
}

export interface ActivityFilters {
  kind: QuestionBankActivityKind | null;
  actorId: string | null;
  mine: boolean;
}

/** @description The full activity history, filtered, loaded a page at a time ("Show more"). */
export function useActivityHistory(
  filters: ActivityFilters,
): UseInfiniteQueryResult<InfiniteData<QuestionBankActivityPage, string | null>> {
  return useInfiniteQuery({
    queryKey: [...ACTIVITY_KEY, 'history', filters],
    queryFn: ({ pageParam }) =>
      fetchActivity({
        kind: filters.kind ?? undefined,
        actorId: filters.actorId ?? undefined,
        mine: filters.mine,
        cursor: pageParam,
        limit: ACTIVITY_PAGE_SIZE,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

export interface ReviewQueueActions {
  approve: UseMutationResult<void, Error, string>;
  reject: UseMutationResult<void, Error, { id: string; reason: string }>;
  submit: UseMutationResult<void, Error, string>;
  update: UseMutationResult<void, Error, { id: string; input: CreateContentBankItemInput }>;
}

/**
 * @description Approve, reject, send for review and edit. Each one refreshes every queue list and
 * the activity (summary and history) when it succeeds, since any of them can move a question
 * between lists and adds a line to the history.
 */
export function useReviewQueueActions(): ReviewQueueActions {
  const queryClient = useQueryClient();
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
    void queryClient.invalidateQueries({ queryKey: ACTIVITY_KEY });
  };
  return {
    approve: useMutation({ mutationFn: approveReviewItem, onSuccess: refresh }),
    reject: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectReviewItem(id, reason),
      onSuccess: refresh,
    }),
    submit: useMutation({ mutationFn: submitReviewItem, onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: CreateContentBankItemInput }) =>
        updateReviewItem(id, input),
      onSuccess: refresh,
    }),
  };
}
