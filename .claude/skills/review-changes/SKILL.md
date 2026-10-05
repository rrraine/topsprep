---
name: review-changes
description: Review code changes for bugs, security gaps, missing validation, and edge cases. Use for code review requests, "review my changes," or checks before commit or merge.
---

1. Scope: use the scope given by the user or command. If none, use `git diff` against the base branch (or uncommitted changes if none).

2. Read the changed code and the code around it (callers, related files), not just the changed lines.

3. Look for problems in the new code:
   - Bugs: wrong logic, null or empty input, off-by-one, unhandled errors, race conditions
   - Security: missing auth checks, unvalidated or unescaped input, leaked secrets
   - Missing validation at boundaries (API input, forms, uploads)
   - Real maintenance risks: duplicated logic, dead code, hidden coupling
   - New logic with no tests (do not run tests)

4. Do not report style issues. Do not report breakage of existing behavior; `regression-check` handles that. Do not edit code.

5. Format each finding, highest severity first:
   1. **[High/Medium/Low] Short title** — `path/to/file:line`
      - What is wrong and why it matters
      - Possible fix

6. If nothing is found, say so in one line and list what you checked. Mention anything you could not verify.

Keep explanations short and simple.
