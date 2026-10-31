-- Hand-written rename migration — `prisma migrate dev`'s diff engine can't tell a rename from a
-- drop+recreate, and would have dropped any existing goal_level values (see schema.prisma's
-- goalCompetencyLevel doc comment). Rename only; no data is dropped.

ALTER TABLE "users" RENAME COLUMN "goal_level" TO "goal_competency_level";
ALTER TABLE "users" RENAME CONSTRAINT "users_goal_level_range" TO "users_goal_competency_level_range";
