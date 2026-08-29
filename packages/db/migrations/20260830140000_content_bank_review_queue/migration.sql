-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('MCQ', 'CODING', 'DIAGRAM');

-- CreateEnum
CREATE TYPE "ItemOrigin" AS ENUM ('HUMAN_AUTHORED', 'AI_DRAFTED');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "practice_items" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "author_id" UUID,
    "draft_id" UUID,
    "type" "ItemType" NOT NULL,
    "difficulty" SMALLINT NOT NULL,
    "payload" JSONB NOT NULL,
    "origin" "ItemOrigin" NOT NULL,
    "reference_lesson_url" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "practice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_drafts" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "type" "ItemType" NOT NULL,
    "difficulty" SMALLINT NOT NULL,
    "payload" JSONB NOT NULL,
    "origin" "ItemOrigin" NOT NULL,
    "reference_lesson_url" TEXT,
    "status" "ReviewStatus" NOT NULL,
    "submitted_by_id" UUID,
    "reviewer_id" UUID,
    "review_notes" TEXT,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "item_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_explanations" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_explanations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "practice_items_draft_id_key" ON "practice_items"("draft_id");

-- CreateIndex
CREATE INDEX "practice_items_topic_id_idx" ON "practice_items"("topic_id");

-- CreateIndex
CREATE INDEX "practice_items_type_difficulty_idx" ON "practice_items"("type", "difficulty");

-- CreateIndex
CREATE INDEX "item_drafts_status_idx" ON "item_drafts"("status");

-- CreateIndex
CREATE UNIQUE INDEX "item_explanations_item_id_key" ON "item_explanations"("item_id");

-- AddForeignKey
ALTER TABLE "practice_items" ADD CONSTRAINT "practice_items_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "syllabus_topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_items" ADD CONSTRAINT "practice_items_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_items" ADD CONSTRAINT "practice_items_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "item_drafts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_drafts" ADD CONSTRAINT "item_drafts_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "syllabus_topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_drafts" ADD CONSTRAINT "item_drafts_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_drafts" ADD CONSTRAINT "item_drafts_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_explanations" ADD CONSTRAINT "item_explanations_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "practice_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraint: ARCHITECTURE.md §8 "a second admin approves" rule, not expressible via Prisma schema.
ALTER TABLE "item_drafts" ADD CONSTRAINT "item_drafts_reviewer_not_submitter"
  CHECK (reviewer_id IS NULL OR reviewer_id <> submitted_by_id);

-- CheckConstraint: difficulty range (A2's tier naming is deferred, but 1-5 itself is settled).
ALTER TABLE "practice_items" ADD CONSTRAINT "practice_items_difficulty_range"
  CHECK (difficulty BETWEEN 1 AND 5);
