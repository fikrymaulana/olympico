ALTER TYPE "invitation_status" ADD VALUE 'cancelled';--> statement-breakpoint
ALTER TABLE "child_invitations" ADD COLUMN "consent_form_version" text;--> statement-breakpoint
ALTER TABLE "child_invitations" ADD COLUMN "consent_purposes" text[];--> statement-breakpoint
ALTER TABLE "child_invitations" ADD COLUMN "consent_given_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "child_invitations" ADD COLUMN "consent_ip_address" text;--> statement-breakpoint
ALTER TABLE "child_invitations" ADD COLUMN "consent_user_agent" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "child_invitations_family_status_idx" ON "child_invitations" USING btree ("family_id","status");