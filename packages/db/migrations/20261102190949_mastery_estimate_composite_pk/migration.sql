/*
  Warnings:

  - The primary key for the `mastery_estimates` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `mastery_estimates` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "mastery_estimates_user_id_topic_id_key";

-- AlterTable
ALTER TABLE "mastery_estimates" DROP CONSTRAINT "mastery_estimates_pkey",
DROP COLUMN "id",
ADD CONSTRAINT "mastery_estimates_pkey" PRIMARY KEY ("user_id", "topic_id");
