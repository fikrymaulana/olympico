ALTER TABLE "email_verification_tokens" DROP CONSTRAINT "email_verification_tokens_token_unique";--> statement-breakpoint
ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "password_reset_tokens_token_unique";--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_token_unique";--> statement-breakpoint
ALTER TABLE "email_verification_tokens" DROP COLUMN IF EXISTS "token";--> statement-breakpoint
ALTER TABLE "password_reset_tokens" DROP COLUMN IF EXISTS "token";--> statement-breakpoint
ALTER TABLE "sessions" DROP COLUMN IF EXISTS "token";