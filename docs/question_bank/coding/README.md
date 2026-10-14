# Coding question content

Everything the 23 **Performance / Coding** items need that the spreadsheet can't hold.

| Path                   | What it is                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rewrites.json`        | New question / scenario / explanation text for 22 rows: 13 **reworded** (same task, plus an exact Input / Output section) and 9 **replaced** (original couldn't run in Judge0). |
| `solutions/<ID>.py`    | Reference solution for each question: reads stdin, prints stdout. **Must stay Python 3.8-compatible**, because Judge0 runs Python 3.8.1.                                        |
| `inputs/<ID>.json`     | The 25 test inputs per question, as `{ name, stdin }`. Cases 1–3 (`example 1..3`) are shown to students as worked examples; 4–25 (`hidden N`) are not.                          |
| `test-cases/<ID>.json` | **Generated, don't edit by hand.** The 25 `{ name, stdin, expectedOutput }` test cases, in exactly the format the Admin modal's test-case upload accepts.                       |

## Why questions were changed

A test case feeds a program some input and compares what it prints. Most of the original Coding
questions couldn't be tested that way:

- **Reworded (13):** the question asked for a Python _function_ (e.g. `bfs(graph, start)`) or a
  refactor with no defined input/output. The task is unchanged; an **Input / Output** section now
  says exactly what the program reads and prints.
- **Replaced (9):** 7 SQL questions (Judge0 has no SQL language here), a TCP sockets question
  (no network in the sandbox), and a bcrypt + database login (no external libraries). Each became
  a runnable program on the same concept. For example, the GROUP BY question now computes
  COUNT / AVG / per-program averages from rows of input. The original wording is in git history.
- **Unchanged (1):** `M1-1.5.2.1-010` was already a read-input, print-output program.

> ⚠️ These questions and all test cases are **AI-drafted** and were published **without admin
> review**, at the project owner's request (an exception to design rule #3). They're stored with
> `origin = 'AI_DRAFTED'` so they can be found for a later review or rollback.

## Workflow

```bash
# 1. After editing a solution or an input: rebuild the expected outputs
pnpm build:coding-test-cases

# 2. After editing rewrites.json: write the text into the spreadsheet (dry run first)
python docs/question_bank/scripts/update-coding-rows-in-sheet.py
python docs/question_bank/scripts/update-coding-rows-in-sheet.py --write

# 3. Import into the database (dry run first)
pnpm import:coding-items
pnpm import:coding-items -- --commit
```

The spreadsheet is the source of truth for question text. The importer reads the sheet, not
`rewrites.json`, and refuses to commit if a row's Review Notes don't mention its test-case file,
which means step 2 hasn't been run.

## Total score

`totalScore` = difficulty base (Medium 40, Hard 50) + 2 × estimated minutes, rounded to the
nearest 5 and kept within 40–100. Every Hard item outscores every Medium one. Admins can change
any score in the Add/Edit Question modal.
