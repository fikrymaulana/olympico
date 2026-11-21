ALTER TABLE "practice_sessions" ALTER COLUMN "subject_id" DROP NOT NULL;--> statement-breakpoint
-- Hand-added CHECK (drizzle-kit 0.22 does not emit check(); KI-051).
ALTER TABLE "practice_sessions" ADD CONSTRAINT "practice_sessions_subject_mode_check" CHECK ("mode" = 'random' or "subject_id" is not null);
