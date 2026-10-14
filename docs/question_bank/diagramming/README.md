# Diagramming question content

Reference diagrams for the 5 **Performance / UML / Diagram** items. The spreadsheet describes
each expected diagram only in words, so these files hold the diagrams themselves.

| Path       | What it is                                                                                                                                          |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<ID>.mmd` | Mermaid reference diagram for the question with that Question ID. Drawn from the row's Sample Answer / Answer Explanation and Expected Output text. |

## How these items are graded

A UML/Diagram item stores `{ subtype: 'UML_DIAGRAM', scenario, referenceDiagram, totalScore }`.
The AI compares the student's draw.io diagram, converted to Mermaid, against the item's
`explanation` plus this reference diagram. It scores with the fixed **DIAGRAMMING** rubric from
[`TOPCIT Rubric.md`](../TOPCIT%20Rubric.md) (`DIAGRAMMING_RUBRIC` in `@topsprep/types`), at
standard leniency:

| Criterion                   | Weight |
| --------------------------- | ------ |
| Notation & Syntax           | 20%    |
| Elements                    | 30%    |
| Relationships & Constraints | 30%    |
| Requirement Coverage        | 15%    |
| Layout & Readability        | 5%     |

Each criterion is worth its weight × `totalScore` (the rubric's 40–100 pts weight table). The
reference diagram is never sent to students. After answering, they see the `explanation`.

The sheet's per-row "Evaluation Criteria" ("Total 15 points ...") is **not** used, because the
shared rubric replaces it.

> ⚠️ These reference diagrams are **AI-drafted** and were published **without admin review**, at
> the project owner's request (an exception to design rule #3, the same one made for Coding).
> They're stored with `origin = 'AI_DRAFTED'` so they can be found for a later review or rollback.

## Workflow

```bash
# Import into the database (dry run first)
pnpm import:diagram-items
pnpm import:diagram-items -- --commit
```

The importer refuses to run if a row has no `<ID>.mmd` here, or if the file doesn't start with a
Mermaid diagram type (`flowchart`, `classDiagram`, `erDiagram`, ...). Preview a diagram by pasting
it into <https://mermaid.live>.

New UML/Diagram questions can also be added one at a time in the Admin **Add Question** modal.
It accepts a draw.io `.xml`/`.drawio` or Mermaid `.mmd`/`.mermaid` reference diagram, and rejects
anything else (PDF, DOCX, images).

## Total score

`totalScore` = difficulty base (Medium 40, Hard 50) + 2 × estimated minutes, rounded to the
nearest 5 and kept within 40–100. This is the same formula the Coding import uses. Admins can
change any score in the Add/Edit Question modal.
