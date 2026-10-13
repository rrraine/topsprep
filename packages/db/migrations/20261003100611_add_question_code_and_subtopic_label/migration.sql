-- AlterTable
ALTER TABLE "item_drafts" ADD COLUMN     "question_code" TEXT,
ADD COLUMN     "subtopic_id" UUID;

-- AlterTable
ALTER TABLE "practice_items" ADD COLUMN     "question_code" TEXT,
ADD COLUMN     "subtopic_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "item_drafts_question_code_key" ON "item_drafts"("question_code");

-- CreateIndex
CREATE UNIQUE INDEX "practice_items_question_code_key" ON "practice_items"("question_code");

-- AddForeignKey
ALTER TABLE "practice_items" ADD CONSTRAINT "practice_items_subtopic_id_fkey" FOREIGN KEY ("subtopic_id") REFERENCES "subtopics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_drafts" ADD CONSTRAINT "item_drafts_subtopic_id_fkey" FOREIGN KEY ("subtopic_id") REFERENCES "subtopics"("id") ON DELETE SET NULL ON UPDATE CASCADE;
