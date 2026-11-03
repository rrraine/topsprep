-- AlterTable
ALTER TABLE "practice_sessions" ADD COLUMN     "served_item_ids" UUID[] DEFAULT ARRAY[]::UUID[];
