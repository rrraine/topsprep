/*
  Warnings:

  - You are about to drop the column `payload` on the `item_drafts` table. All the data in the column will be lost.
  - You are about to drop the column `payload` on the `practice_items` table. All the data in the column will be lost.
  - Added the required column `content_data` to the `item_drafts` table without a default value. This is not possible if the table is not empty.
  - Added the required column `explanation` to the `item_drafts` table without a default value. This is not possible if the table is not empty.
  - Added the required column `question` to the `item_drafts` table without a default value. This is not possible if the table is not empty.
  - Added the required column `content_data` to the `practice_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `explanation` to the `practice_items` table without a default value. This is not possible if the table is not empty.
  - Added the required column `question` to the `practice_items` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "item_drafts" DROP COLUMN "payload",
ADD COLUMN     "content_data" JSONB NOT NULL,
ADD COLUMN     "explanation" TEXT NOT NULL,
ADD COLUMN     "question" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "practice_items" DROP COLUMN "payload",
ADD COLUMN     "content_data" JSONB NOT NULL,
ADD COLUMN     "explanation" TEXT NOT NULL,
ADD COLUMN     "question" TEXT NOT NULL;
