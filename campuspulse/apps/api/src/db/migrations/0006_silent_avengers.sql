CREATE TABLE "event_captains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"captain_id" uuid NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_captains_event_captain_unique" UNIQUE("event_id","captain_id")
);
--> statement-breakpoint
ALTER TABLE "event_captains" ADD CONSTRAINT "event_captains_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_captains" ADD CONSTRAINT "event_captains_captain_id_users_id_fk" FOREIGN KEY ("captain_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_captains_event_id_idx" ON "event_captains" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_captains_captain_id_idx" ON "event_captains" USING btree ("captain_id");