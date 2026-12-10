import { utils, write } from 'xlsx';
import { describe, expect, it } from 'vitest';
import { isXlsxFile, parseXlsxRecords, parseSpreadsheetFile } from './spreadsheet';

/** Builds a one-sheet workbook's bytes from a header row + data rows, as a real `.xlsx` upload
 *  would arrive. */
function workbookArrayBuffer(rows: unknown[][]): ArrayBuffer {
  const sheet = utils.aoa_to_sheet(rows);
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, 'Sheet1');
  const buffer: Buffer = write(workbook, { type: 'buffer', bookType: 'xlsx' });
  // A Node `Buffer`'s backing store is always a real `ArrayBuffer`, never a `SharedArrayBuffer` —
  // `@types/node` just types `.buffer` as the broader `ArrayBufferLike` to cover both.
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

describe('isXlsxFile', () => {
  it('recognizes .xlsx and .xls by extension regardless of the browser-reported type', () => {
    expect(isXlsxFile(new File([], 'questions.xlsx', { type: '' }))).toBe(true);
    expect(isXlsxFile(new File([], 'QUESTIONS.XLS', { type: '' }))).toBe(true);
  });
  it('rejects a .csv file', () => {
    expect(isXlsxFile(new File([], 'questions.csv', { type: 'text/csv' }))).toBe(false);
  });
});

describe('parseXlsxRecords', () => {
  it('normalizes headers and stringifies every cell, matching the CSV path', () => {
    const buffer = workbookArrayBuffer([
      ['Question', 'Topic', 'Type', 'Correct Answer'],
      ['Which data structure uses FIFO order?', 'Data Structures', 'multiple-choice', 'Queue'],
    ]);
    expect(parseXlsxRecords(buffer)).toEqual([
      {
        question: 'Which data structure uses FIFO order?',
        topic: 'Data Structures',
        type: 'multiple-choice',
        correctanswer: 'Queue',
      },
    ]);
  });

  it('drops fully blank rows and returns [] for a header-only sheet', () => {
    const buffer = workbookArrayBuffer([['question', 'topic'], ['', ''], []]);
    expect(parseXlsxRecords(buffer)).toEqual([]);
  });
});

describe('parseSpreadsheetFile', () => {
  it('reads an uploaded .xlsx File end to end', async () => {
    const buffer = workbookArrayBuffer([
      ['question', 'topic', 'type', 'aiExplanationText'],
      ['What is 2+2?', 'Math', 'short-answer', 'Basic arithmetic.'],
    ]);
    const file = new File([buffer], 'questions.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    expect(await parseSpreadsheetFile(file)).toEqual([
      {
        question: 'What is 2+2?',
        topic: 'Math',
        type: 'short-answer',
        aiexplanationtext: 'Basic arithmetic.',
      },
    ]);
  });

  it('still reads a plain .csv File', async () => {
    const file = new File(['question,topic\nWhat is 2+2?,Math'], 'questions.csv', {
      type: 'text/csv',
    });
    expect(await parseSpreadsheetFile(file)).toEqual([{ question: 'What is 2+2?', topic: 'Math' }]);
  });
});
