"""
One-off: writes Answer Explanation text for the 177 Short Answer / Identification rows that had
neither Expected Output nor Answer Explanation populated (see import-short-answer-identification.ts's
`usedPlaceholderExplanation` note). Source text is docs/question_bank/identification-explanations.json
(questionCode -> explanation), authored to backfill this gap.

Uses openpyxl (same approach as update-coding-rows-in-sheet.py) so only the touched cells change -
other sheets, formatting, and data validation are preserved.

Usage (from the repo root):
  python docs/question_bank/scripts/backfill-identification-explanations.py            # dry run
  python docs/question_bank/scripts/backfill-identification-explanations.py --write    # applies it

Safety: refuses to write when the spreadsheet has uncommitted git changes, same as
update-coding-rows-in-sheet.py.
"""
import json
import os
import subprocess
import sys

import openpyxl

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORKBOOK = os.path.join(ROOT, 'docs', 'question_bank', 'TOPSPREP_Question_Bank.xlsx')
EXPLANATIONS_PATH = os.path.join(ROOT, 'docs', 'question_bank', 'identification-explanations.json')
SHEET = 'Copy of Question Bank 1'


def is_dirty():
    result = subprocess.run(['git', 'status', '--porcelain', '--', WORKBOOK], cwd=ROOT,
                            stdout=subprocess.PIPE, universal_newlines=True, check=True)
    return result.stdout.strip() != ''


def main():
    write = '--write' in sys.argv

    with open(EXPLANATIONS_PATH, encoding='utf-8') as f:
        explanations = json.load(f)

    workbook = openpyxl.load_workbook(WORKBOOK)
    sheet = workbook[SHEET]
    header = [cell.value for cell in sheet[1]]
    column = {name: header.index(name) + 1 for name in header if name}

    rows_by_id = {}
    for row in range(2, sheet.max_row + 1):
        qid = sheet.cell(row, column['Question ID']).value
        if qid:
            rows_by_id[qid] = row

    missing = sorted(set(explanations) - set(rows_by_id))
    if missing:
        sys.exit('Question IDs not found in the sheet: %s' % missing)

    changes = []
    for qid, explanation in explanations.items():
        row = rows_by_id[qid]
        current_expected = sheet.cell(row, column['Expected Output']).value
        current_explanation = sheet.cell(row, column['Answer Explanation']).value
        has_expected = current_expected and current_expected != 'N/A'
        has_explanation = current_explanation and current_explanation != 'N/A'
        if has_expected or has_explanation:
            print('%s: already has an explanation, skipping' % qid)
            continue
        changes.append((qid, row, explanation))

    for qid, _row, explanation in changes:
        print('%s -> %s' % (qid, explanation[:80] + ('...' if len(explanation) > 80 else '')))
    print('\n%d row(s) to update.' % len(changes))

    if not write:
        print('Dry run only - nothing written. Re-run with --write to apply.')
        return
    if not changes:
        print('Nothing to write.')
        return

    if is_dirty():
        sys.exit('The spreadsheet has uncommitted changes, so git is not a clean backup. Commit '
                 'them first before running --write.')

    for qid, row, explanation in changes:
        sheet.cell(row, column['Answer Explanation']).value = explanation
    workbook.save(WORKBOOK)

    check = openpyxl.load_workbook(WORKBOOK)[SHEET]
    wrong = [qid for qid, row, explanation in changes
             if check.cell(row, column['Answer Explanation']).value != explanation]
    if wrong:
        sys.exit('Saved file does not match for: %s' % wrong)
    print('Wrote and verified %d cell(s) in %s.' % (len(changes), WORKBOOK))


if __name__ == '__main__':
    main()
