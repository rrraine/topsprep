-- AlterTable
ALTER TABLE "users" ADD COLUMN     "first_suggested_topic_id" UUID;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_first_suggested_topic_id_fkey" FOREIGN KEY ("first_suggested_topic_id") REFERENCES "topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;
