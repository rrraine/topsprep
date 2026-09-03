export type ContentBankItemType = 'multiple-choice' | 'coding' | 'short-answer' | 'diagramming';

export type ContentBankDifficulty = 'easy' | 'medium' | 'hard';

export type ContentBankStatus = 'published' | 'draft' | 'under-review';

/** One row of the Content Bank table — an authored practice item awaiting/under management. */
export interface ContentBankItem {
  id: string;
  question: string;
  topic: string;
  type: ContentBankItemType;
  difficulty: ContentBankDifficulty;
  status: ContentBankStatus;
  /** ISO 8601 timestamp of the item's last edit. */
  lastUpdated: string;
}

/** Paginated response shape for the Content Bank list endpoint. */
export interface ContentBankListResponse {
  items: ContentBankItem[];
  /** Total matching items on the backend, independent of how many `items` were returned. */
  total: number;
}
