import type { ContentBankItem } from '@topsprep/types';

/** The columns of the Content Bank export, in order. */
const EXPORT_HEADERS = [
  'Question',
  'Topic',
  'Type',
  'Status',
  'Practical',
  'Last updated',
  'Id',
] as const;

/**
 * @description One CSV cell. Quotes anything with a comma, quote or line break (RFC 4180), and
 * prefixes a cell that starts with `=`, `+`, `-` or `@` with a single quote so a spreadsheet
 * shows it as text instead of running it as a formula (question text is admin-typed, and an
 * export gets opened in Excel).
 */
export function toCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * @description The Content Bank rows as CSV text with a header row, for the admin's Export
 * button. Metadata only: no answer keys, options or explanations leave the app in a file.
 * @param items - The rows to export, in the order they should appear.
 */
export function contentBankItemsToCsv(items: ContentBankItem[]): string {
  const rows = items.map((item) =>
    [
      item.question,
      item.topic,
      item.type,
      item.status,
      item.practicalKind ?? '',
      item.lastUpdated,
      item.id,
    ]
      .map(toCsvCell)
      .join(','),
  );
  return [EXPORT_HEADERS.join(','), ...rows].join('\r\n') + '\r\n';
}
