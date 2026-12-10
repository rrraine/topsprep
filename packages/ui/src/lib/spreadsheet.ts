import { read, utils } from 'xlsx';
import { parseCsvRecords, recordsFromMatrix } from './csv';

const XLSX_EXTENSIONS = ['.xlsx', '.xls'];
const XLSX_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
];

/** @description True when `file` looks like an Excel workbook, by extension or MIME type — the
 *  browser doesn't always set a reliable `type` for `.xlsx`. */
export function isXlsxFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return XLSX_EXTENSIONS.some((ext) => name.endsWith(ext)) || XLSX_MIME_TYPES.includes(file.type);
}

/**
 * @description Reads an Excel workbook's first sheet into header-keyed records, using the same
 * header-normalization and row shape as {@link parseCsvRecords} so one validation pipeline
 * (`buildRowResult` in `ImportCsvModal`) handles both file types.
 * @param buffer - The raw `.xlsx`/`.xls` file bytes.
 */
export function parseXlsxRecords(buffer: ArrayBuffer): Record<string, string>[] {
  const workbook = read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];

  const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false });
  const matrix = rows
    .map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))))
    .filter((row) => row.some((cell) => cell.trim() !== ''));

  return recordsFromMatrix(matrix);
}

/**
 * @description Parses an uploaded file — CSV or Excel — into the same header-keyed record shape,
 * so the Content Bank import modal doesn't need to branch on file type beyond this one call.
 */
export async function parseSpreadsheetFile(file: File): Promise<Record<string, string>[]> {
  if (isXlsxFile(file)) return parseXlsxRecords(await file.arrayBuffer());
  return parseCsvRecords(await file.text());
}
