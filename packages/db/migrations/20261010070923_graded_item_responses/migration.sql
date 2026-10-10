-- AlterTable
ALTER TABLE "item_responses" ADD COLUMN     "grading_detail" JSONB,
ADD COLUMN     "max_points" SMALLINT,
ADD COLUMN     "points_awarded" DECIMAL(6,2),
ADD COLUMN     "response_payload" JSONB;

-- CheckConstraint: a graded score can never exceed the item's own maximum or go negative, and the
-- two columns are set together (both null on diagnostic/ungraded rows) — same hand-added
-- discipline as mastery_estimates_estimate_is_probability.
ALTER TABLE "item_responses" ADD CONSTRAINT "item_responses_points_within_max"
  CHECK (
    (points_awarded IS NULL OR max_points IS NOT NULL)
    AND (points_awarded IS NULL OR (points_awarded >= 0 AND points_awarded <= max_points))
  );
