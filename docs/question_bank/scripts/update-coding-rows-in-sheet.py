"""
Writes the Coding question rewrites (docs/question_bank/coding/rewrites.json) back into
TOPSPREP_Question_Bank.xlsx, sheet "Copy of Question Bank 1" - the sheet every import script
reads - so the spreadsheet and the database stay in sync.

Uses openpyxl rather than the `xlsx` npm package the importers read with: openpyxl edits only the
cells it touches and keeps the workbook's other sheets, formatting and data validation, whereas
`xlsx` would rewrite the whole file and drop styling.

What changes, per Coding row (rows are found by Question ID, never by row number):
  - every row in rewrites.json: Question, Context / Scenario, Answer Explanation
  - "replaced" rows only: Expected Output, Evaluation Criteria, and Sample Answer / Solution (set
    to the reference solution in coding/solutions/<ID>.py), since the old values described the
    original, non-runnable task
  - every Coding row (including ones with no rewrite): Review Notes (what changed + the test-case
    file path), Status, Version, Date Updated

Usage (from the repo root):
  python docs/question_bank/scripts/update-coding-rows-in-sheet.py                 # dry run: prints every change
  python docs/question_bank/scripts/update-coding-rows-in-sheet.py --write         # applies them
  python docs/question_bank/scripts/update-coding-rows-in-sheet.py --write --allow-dirty

Safety: refuses to write when the spreadsheet has uncommitted git changes (git would then no
longer be a clean backup), unless --allow-dirty is passed - in which case a copy of the current
file is saved to the system temp folder first. After saving, the file is re-opened and every
changed cell is checked. Re-running is safe: cells that already hold the target text are left
alone, and Version is only bumped when something else in the row changed.
"""
import datetime
import json
import os
import shutil
import subprocess
import sys
import tempfile

import openpyxl

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
WORKBOOK = os.path.join(ROOT, 'docs', 'question_bank', 'TOPSPREP_Question_Bank.xlsx')
CODING_DIR = os.path.join(ROOT, 'docs', 'question_bank', 'coding')
SHEET = 'Copy of Question Bank 1'

STATUS = 'Published (AI-drafted)'
TODAY = datetime.date.today().isoformat()

AI_NOTE = ('AI-drafted (Claude) and published without admin review at the project '
           "owner's request; find these items with origin = AI_DRAFTED.")
KIND_NOTES = {
    'reworded': ('Reworded: added an exact Input / Output section so the task can be graded with '
                 'Judge0 test cases. The task itself is unchanged.'),
    'replaced': ("Replaced: the original task couldn't run in the Judge0 code runner (no SQL "
                 'language, network access or external libraries there), so it was rewritten as a '
                 'runnable program on the same concept. The original wording is in git history.'),
    None: 'Question text unchanged; test cases added.',
}


def test_case_path(qid):
    return 'docs/question_bank/coding/test-cases/%s.json' % qid


def is_dirty():
    result = subprocess.run(['git', 'status', '--porcelain', '--', WORKBOOK], cwd=ROOT,
                            stdout=subprocess.PIPE, universal_newlines=True, check=True)
    return result.stdout.strip() != ''


def short(value, limit=70):
    text = '' if value is None else str(value).replace('\n', ' / ')
    return text if len(text) <= limit else text[:limit - 1] + '…'


def main():
    write = '--write' in sys.argv
    allow_dirty = '--allow-dirty' in sys.argv

    with open(os.path.join(CODING_DIR, 'rewrites.json'), encoding='utf-8') as f:
        rewrites = json.load(f)

    workbook = openpyxl.load_workbook(WORKBOOK)
    sheet = workbook[SHEET]
    header = [cell.value for cell in sheet[1]]
    column = {name: header.index(name) + 1 for name in header if name}

    coding_rows = {}
    for row in range(2, sheet.max_row + 1):
        if (sheet.cell(row, column['Question Type']).value == 'Performance'
                and sheet.cell(row, column['Performance Type']).value == 'Coding'):
            coding_rows[sheet.cell(row, column['Question ID']).value] = row

    missing = sorted(set(rewrites) - set(coding_rows))
    if missing:
        sys.exit('Rewrites for Question IDs not found as Coding rows in the sheet: %s' % missing)

    changes = []  # (qid, column name, old, new)
    for qid in sorted(coding_rows):
        row = coding_rows[qid]
        rewrite = rewrites.get(qid)
        kind = rewrite['kind'] if rewrite else None
        if not os.path.exists(os.path.join(ROOT, test_case_path(qid))):
            sys.exit('%s: missing %s - run pnpm build:coding-test-cases first' % (qid, test_case_path(qid)))

        targets = {}
        if rewrite:
            targets['Question'] = rewrite['question']
            targets['Context / Scenario'] = rewrite['scenario'] or 'N/A'
            targets['Answer Explanation'] = rewrite['answerExplanation']
            if kind == 'replaced':
                with open(os.path.join(CODING_DIR, 'solutions', qid + '.py'), encoding='utf-8') as f:
                    targets['Sample Answer / Solution'] = f.read().rstrip('\n')
                targets['Expected Output'] = rewrite['expectedOutput']
                targets['Evaluation Criteria'] = rewrite['evaluationCriteria']
        targets['Review Notes'] = '%s %s Test cases: %s' % (AI_NOTE, KIND_NOTES[kind], test_case_path(qid))
        targets['Status'] = STATUS

        row_changes = [(qid, name, sheet.cell(row, column[name]).value, value)
                       for name, value in targets.items()
                       if sheet.cell(row, column[name]).value != value]
        if not row_changes:
            continue
        old_version = sheet.cell(row, column['Version']).value
        try:
            new_version = int(old_version) + 1
        except (TypeError, ValueError):
            new_version = 2  # the unversioned original counts as version 1
        row_changes.append((qid, 'Version', old_version, new_version))
        row_changes.append((qid, 'Date Updated', sheet.cell(row, column['Date Updated']).value, TODAY))
        changes.extend(row_changes)

    for qid, name, old, new in changes:
        print('%s | %-24s | %s  ->  %s' % (qid, name, short(old, 40), short(new)))
    rows_touched = len({change[0] for change in changes})
    print('\n%d cell change(s) across %d of %d Coding rows.' % (len(changes), rows_touched, len(coding_rows)))

    if not write:
        print('Dry run only - nothing written. Re-run with --write to apply.')
        return
    if not changes:
        print('Nothing to write.')
        return

    if is_dirty():
        if not allow_dirty:
            sys.exit('The spreadsheet has uncommitted changes, so git is not a clean backup. Commit '
                     'them first, or pass --allow-dirty to save a backup copy and continue.')
        backup = os.path.join(tempfile.gettempdir(), 'TOPSPREP_Question_Bank.backup-%s.xlsx'
                              % datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))
        shutil.copy2(WORKBOOK, backup)
        print('Uncommitted changes present - backup saved to %s' % backup)

    for qid, name, _old, new in changes:
        sheet.cell(coding_rows[qid], column[name]).value = new
    workbook.save(WORKBOOK)

    # Read the saved file back and confirm every cell holds exactly what was written.
    check = openpyxl.load_workbook(WORKBOOK)[SHEET]
    wrong = [(qid, name) for qid, name, _old, new in changes
             if check.cell(coding_rows[qid], column[name]).value != new]
    if wrong:
        sys.exit('Saved file does not match for: %s' % wrong)
    print('Wrote and verified %d cell(s) in %s.' % (len(changes), WORKBOOK))


if __name__ == '__main__':
    main()
