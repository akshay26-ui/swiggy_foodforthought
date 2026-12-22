ALTER TYPE "public"."event_status" ADD VALUE 'CLOSED_BELOW_THRESHOLD' BEFORE 'CANCELLED';--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_share_token_unique" UNIQUE("share_token");