-- Renamed from 20260929120000 (merged from main) and re-pointed at "topics" instead of
-- "syllabus_topics": its original timestamp sorted before several already-applied migrations
-- on this branch (same clock/timezone gotcha as the other hand-renamed migrations in this repo),
-- and syllabus_topics no longer exists after 20261003092822_refactor_syllabus_topic_hierarchy.
-- Safe to edit — this migration had not been applied anywhere before this rename.

-- CreateTable
CREATE TABLE "item_responses" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "is_correct" BOOLEAN,
    "counts_toward_mastery" BOOLEAN NOT NULL,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_responses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "item_responses_user_id_item_id_idx" ON "item_responses"("user_id", "item_id");

-- CreateIndex
CREATE INDEX "item_responses_session_id_idx" ON "item_responses"("session_id");

-- AddForeignKey
ALTER TABLE "item_responses" ADD CONSTRAINT "item_responses_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_responses" ADD CONSTRAINT "item_responses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_responses" ADD CONSTRAINT "item_responses_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "practice_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "mastery_estimates" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "estimate" DOUBLE PRECISION NOT NULL,
    "observation_count" INTEGER NOT NULL DEFAULT 0,
    "last_computed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mastery_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mastery_estimates_user_id_topic_id_key" ON "mastery_estimates"("user_id", "topic_id");

-- AddForeignKey
ALTER TABLE "mastery_estimates" ADD CONSTRAINT "mastery_estimates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mastery_estimates" ADD CONSTRAINT "mastery_estimates_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CheckConstraint: estimate is a BKT probability, never a raw score — bounds it at the schema
-- level so a future write path (e.g. a hand-rolled recompute query) can't silently drift outside
-- what MasteryEstimate.estimate's doc comment promises.
ALTER TABLE "mastery_estimates" ADD CONSTRAINT "mastery_estimates_estimate_is_probability"
  CHECK (estimate >= 0 AND estimate <= 1);

-- CreateTable
CREATE TABLE "mastery_snapshots" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "topic_id" UUID NOT NULL,
    "estimate" DOUBLE PRECISION NOT NULL,
    "is_baseline" BOOLEAN NOT NULL DEFAULT false,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mastery_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mastery_snapshots_user_id_topic_id_idx" ON "mastery_snapshots"("user_id", "topic_id");

-- AddForeignKey
ALTER TABLE "mastery_snapshots" ADD CONSTRAINT "mastery_snapshots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mastery_snapshots" ADD CONSTRAINT "mastery_snapshots_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mastery_snapshots" ADD CONSTRAINT "mastery_snapshots_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CheckConstraint: same rationale as mastery_estimates_estimate_is_probability above.
ALTER TABLE "mastery_snapshots" ADD CONSTRAINT "mastery_snapshots_estimate_is_probability"
  CHECK (estimate >= 0 AND estimate <= 1);
