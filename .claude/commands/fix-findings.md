\---

name: fix-findings

description: Fix issues reported by review-changes and regression-check. Use when the user says "fix these," "fix the findings," or "fix issue 2 and 3" after a review.

\---

1\. Scope: fix the findings from the latest combined report in this conversation. If the user names specific numbers or severities, fix only those. If there is no report, ask the user to run the review first.

2\. For each finding, highest severity first:

&#x20; - Re-read the code. Confirm the issue is still real. If it is not (already fixed, false alarm), skip it and say why.

&#x20; - Make the smallest change that fixes it. No refactors, renames, or style cleanup.

&#x20; - Stay inside the files and code paths the finding points to. If the fix needs changes elsewhere, list them and continue.

3\. Ask before acting if the fix:

&#x20; - Changes a public API, function signature, or database schema

&#x20; - Adds or edits a migration

&#x20; - Deletes code or data

&#x20; - Has more than one reasonable approach with different trade-offs

4\. Add or update a test for each fix when the project has a test setup. Keep it small and focused on the reported issue.

5\. After all fixes, run the tests for the affected areas. If a test fails, find out whether your fix caused it. Fix it or report it. Do not edit or delete existing tests just to make them pass.

6\. Do not commit, push, or install new dependencies.

7\. Report in this format:

&#x20; - \*\*Fixed:\*\* numbered list, each with `path/to/file:line` and a one-line description of the change

&#x20; - \*\*Skipped:\*\* finding number and the reason

&#x20; - \*\*Needs your decision:\*\* finding number and the question

&#x20; - \*\*Tests:\*\* what ran and the result

Keep explanations short and simple.
