/*
  Warnings:

  - You are about to drop the column `subject_code` on the `mock_exam_items` table. All the data in the column will be lost.
  - Added the required column `domain_id` to the `mock_exam_items` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "mock_exam_items" DROP COLUMN "subject_code",
ADD COLUMN     "domain_id" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_domain_id_fkey" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
