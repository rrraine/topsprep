---
name: regression-check
description: Check code changes for regressions in existing behavior. Use before merge or commit, after a refactor or bug fix, or when asked "did I break anything?"
---

1. Scope: use the scope given by the user or command. If none, use `git diff` against the base branch (or uncommitted changes if none).

2. Trace what depends on the changed code:
   - Callers, API endpoints, UI flows, DB queries and migrations, integrations
   - Changed function signatures, types, config, or env variables
   - Auth or permission behavior

3. Run the existing tests for the affected areas. Report failures. Note tests that no longer cover the old behavior.

4. Report only realistic regression risks: things that worked before and may now fail. Skip issues already reported by `review-changes` in this session. Do not edit code.

5. Format each finding, highest severity first:
   1. **[High/Medium/Low] Short title** — `path/to/file:line`
      - What worked before and how the change could break it
      - Possible fix

6. If nothing is found, say so in one line and list what you checked (including test results). Mention anything you could not verify.

Keep explanations short and simple.
