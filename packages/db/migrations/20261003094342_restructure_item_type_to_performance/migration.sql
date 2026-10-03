-- AlterEnum
-- CODING and DIAGRAM are merged into a single PERFORMANCE value, discriminated by
-- contentData.subtype ('CODING' | 'UML_DIAGRAM' | 'CASE_ANALYSIS') — matches the official TOPCIT
-- question bank's Question Type/Performance Type split. Safe: practice_items/item_drafts are
-- both empty (no questions imported yet).
BEGIN;
CREATE TYPE "ItemType_new" AS ENUM ('MCQ', 'SHORT_ANSWER', 'DESCRIPTION', 'PERFORMANCE');
ALTER TABLE "practice_items" ALTER COLUMN "type" TYPE "ItemType_new" USING ("type"::text::"ItemType_new");
ALTER TABLE "item_drafts" ALTER COLUMN "type" TYPE "ItemType_new" USING ("type"::text::"ItemType_new");
ALTER TYPE "ItemType" RENAME TO "ItemType_old";
ALTER TYPE "ItemType_new" RENAME TO "ItemType";
DROP TYPE "public"."ItemType_old";
COMMIT;
