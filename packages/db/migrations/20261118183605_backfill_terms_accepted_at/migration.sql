-- Terms acceptance moved from a per-device browser flag to the account. Students who already
-- finished onboarding necessarily accepted the Terms (they sit before it), so stamp them now —
-- otherwise every existing student would be sent back to /terms at their next sign-in.
UPDATE "users"
SET "terms_accepted_at" = "created_at"
WHERE "goal_competency_level" IS NOT NULL
  AND "terms_accepted_at" IS NULL;
