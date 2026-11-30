-- AlterTable: add display_number nullable first so existing rows can be backfilled
ALTER TABLE "simulation_exam_items" ADD COLUMN "display_number" INTEGER,
ADD COLUMN "part_number" INTEGER;

-- Backfill: every existing slot was its own numbered question (number = paper position)
UPDATE "simulation_exam_items" SET "display_number" = "position";

-- Now the number is required
ALTER TABLE "simulation_exam_items" ALTER COLUMN "display_number" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "simulation_exam_items_exam_id_display_number_part_number_key" ON "simulation_exam_items"("exam_id", "display_number", "part_number");

-- AddIndex (by hand): Postgres treats NULLs as distinct in a unique index, so two single-part
-- rows with the same number would slip past the index above; this partial index closes that gap.
CREATE UNIQUE INDEX "simulation_exam_items_exam_id_display_number_single_key"
  ON "simulation_exam_items"("exam_id", "display_number")
  WHERE "part_number" IS NULL;

-- AddCheck: original question numbers are 1-based
ALTER TABLE "simulation_exam_items" ADD CONSTRAINT "simulation_exam_items_display_number_check"
  CHECK ("display_number" > 0);

-- AddCheck: a part number, when set, is 1-based
ALTER TABLE "simulation_exam_items" ADD CONSTRAINT "simulation_exam_items_part_number_check"
  CHECK ("part_number" IS NULL OR "part_number" > 0);
