/**
 * @description Minimal RFC4180-ish CSV parser: splits `text` into rows of raw string cells,
 * honoring double-quoted fields (embedded commas, embedded newlines, and `""` as an escaped
 * quote). No external dependency — the Import CSV modal is the only caller, and its CSV shape is
 * simple enough not to need a full parsing library.
 * @param text - The raw CSV file contents (any of `\n`/`\r\n` line endings).
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  function pushField(): void {
    row.push(field);
    field = '';
  }

  function pushRow(): void {
    pushField();
    rows.push(row);
    row = [];
  }

  while (i < text.length) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        field += char;
        i += 1;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      i += 1;
    } else if (char === ',') {
      pushField();
      i += 1;
    } else if (char === '\r') {
      i += 1;
    } else if (char === '\n') {
      pushRow();
      i += 1;
    } else {
      field += char;
      i += 1;
    }
  }

  if (field.length > 0 || row.length > 0) pushRow();

  return rows.filter((cells) => !(cells.length === 1 && (cells[0] ?? '').trim() === ''));
}

/**
 * @description Normalizes a header cell (trimmed, lower-cased, spaces/underscores/hyphens
 * stripped) so `"Correct Answer"`, `correct_answer`, and `correctanswer` all address the same
 * field. Shared by the CSV and spreadsheet (XLSX) import paths, which otherwise parse their raw
 * rows differently.
 */
export function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, '');
}

/**
 * @description Turns a matrix of raw string cells (header row + data rows, as either
 * {@link parseCsv} or an XLSX sheet produces) into header-keyed records. Unrecognized headers are
 * kept under their normalized name rather than dropped, so a caller can still report "unknown
 * column" feedback if it wants to.
 */
export function recordsFromMatrix(rows: string[][]): Record<string, string>[] {
  const headerRow = rows[0];
  if (!headerRow) return [];

  const headers = headerRow.map(normalizeHeader);

  return rows.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = (cells[index] ?? '').trim();
    });
    return record;
  });
}

/**
 * @description Parses a CSV file's text into header-keyed records — see {@link recordsFromMatrix}
 * for the header-normalization rules.
 * @param text - The raw CSV file contents.
 */
export function parseCsvRecords(text: string): Record<string, string>[] {
  return recordsFromMatrix(parseCsv(text));
}
