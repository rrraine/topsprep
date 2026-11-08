/*
  Warnings:

  - The `options` column on the `mcq_options` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `correct_ans` column on the `mcq_options` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `model_text` column on the `model_answers` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "mcq_options" DROP COLUMN "options",
ADD COLUMN     "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
DROP COLUMN "correct_ans",
ADD COLUMN     "correct_ans" TEXT[];

-- AlterTable
ALTER TABLE "model_answers" DROP COLUMN "model_text",
ADD COLUMN     "model_text" TEXT[];
