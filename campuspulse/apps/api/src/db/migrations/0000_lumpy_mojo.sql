CREATE TYPE "public"."batch_status" AS ENUM('PENDING', 'PLACED', 'IN_TRANSIT', 'RECEIVED', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."event_status" AS ENUM('DRAFT', 'OPEN', 'NEGOTIATING', 'LOCKING', 'THRESHOLD_REACHED', 'CANCELLED', 'ORDER_PLACED', 'IN_TRANSIT', 'RECEIVED', 'DISTRIBUTING', 'COMPLETED');--> statement-breakpoint
CREATE TYPE "public"."meal_slot" AS ENUM('BREAKFAST', 'LUNCH', 'DINNER');--> statement-breakpoint
CREATE TYPE "public"."participant_status" AS ENUM('REGISTERED', 'SELECTED', 'LOCKED', 'COLLECTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."pickup_pass_status" AS ENUM('ACTIVE', 'USED', 'REVOKED');--> statement-breakpoint
CREATE TYPE "public"."quote_status" AS ENUM('PENDING', 'COUNTERED', 'ACCEPTED', 'REJECTED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."rescue_eligibility_status" AS ENUM('PENDING', 'ELIGIBLE', 'INELIGIBLE', 'CLAIMED', 'DISPOSED');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('ORGANISER', 'STUDENT', 'CAPTAIN', 'VENDOR', 'ADMIN');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"action" text NOT NULL,
	"actor_id" uuid,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_configs" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"budget_per_person" integer NOT NULL,
	"target_participants" integer NOT NULL,
	"min_threshold" integer NOT NULL,
	"selection_deadline" timestamp with time zone NOT NULL,
	"auto_order_enabled" boolean DEFAULT false NOT NULL,
	"veg_nonveg_split" jsonb,
	"delivery_time" text NOT NULL,
	"sponsor_contribution" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_menu_items" (
	"event_id" uuid NOT NULL,
	"meal_id" uuid NOT NULL,
	"approved" boolean DEFAULT false NOT NULL,
	CONSTRAINT "event_menu_items_event_meal_unique" UNIQUE("event_id","meal_id")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organiser_id" uuid NOT NULL,
	"name" text NOT NULL,
	"venue" text NOT NULL,
	"event_date" timestamp with time zone NOT NULL,
	"status" "event_status" DEFAULT 'DRAFT' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"slot" "meal_slot" NOT NULL,
	"delivery_time" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"batch_key" text NOT NULL,
	"locked_count" integer NOT NULL,
	"final_tier_price" integer NOT NULL,
	"status" "batch_status" DEFAULT 'PENDING' NOT NULL,
	"placed_at" timestamp with time zone,
	CONSTRAINT "event_batches_event_id_unique" UNIQUE("event_id"),
	CONSTRAINT "event_batches_batch_key_unique" UNIQUE("batch_key")
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"external_ref" text,
	"status" text NOT NULL,
	"is_simulated" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"meal_id" uuid,
	"status" "participant_status" DEFAULT 'REGISTERED' NOT NULL,
	CONSTRAINT "participants_event_user_unique" UNIQUE("event_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"participant_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"status" "payment_status" DEFAULT 'PENDING' NOT NULL,
	"idempotency_key" text NOT NULL,
	"provider_ref" text,
	"is_simulated" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "pickup_passes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"participant_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"status" "pickup_pass_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pickup_passes_participant_id_unique" UNIQUE("participant_id"),
	CONSTRAINT "pickup_passes_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "pickup_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pass_id" uuid NOT NULL,
	"captain_id" uuid NOT NULL,
	"scanned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pickup_records_pass_id_unique" UNIQUE("pass_id")
);
--> statement-breakpoint
CREATE TABLE "meals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"price" integer NOT NULL,
	"is_veg" boolean DEFAULT true NOT NULL,
	"portion" text
);
--> statement-breakpoint
CREATE TABLE "restaurant_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"status" "quote_status" DEFAULT 'PENDING' NOT NULL,
	"tier_prices" jsonb NOT NULL,
	"valid_until" timestamp with time zone NOT NULL,
	"score" numeric(5, 2),
	"is_simulated" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restaurants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"rating" numeric(3, 2),
	"capacity" integer NOT NULL,
	"is_simulated" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantry_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"owner_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantry_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"name" text NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"reorder_point" integer DEFAULT 0 NOT NULL,
	"unit" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rescue_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"meal_id" uuid,
	"quantity" integer NOT NULL,
	"eligibility_status" "rescue_eligibility_status" DEFAULT 'PENDING' NOT NULL,
	"checklist" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'STUDENT' NOT NULL,
	"campus" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_configs" ADD CONSTRAINT "event_configs_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_menu_items" ADD CONSTRAINT "event_menu_items_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_menu_items" ADD CONSTRAINT "event_menu_items_meal_id_meals_id_fk" FOREIGN KEY ("meal_id") REFERENCES "public"."meals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_organiser_id_users_id_fk" FOREIGN KEY ("organiser_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_slots" ADD CONSTRAINT "meal_slots_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_batches" ADD CONSTRAINT "event_batches_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_batch_id_event_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."event_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_meal_id_meals_id_fk" FOREIGN KEY ("meal_id") REFERENCES "public"."meals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pickup_passes" ADD CONSTRAINT "pickup_passes_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pickup_passes" ADD CONSTRAINT "pickup_passes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pickup_records" ADD CONSTRAINT "pickup_records_pass_id_pickup_passes_id_fk" FOREIGN KEY ("pass_id") REFERENCES "public"."pickup_passes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pickup_records" ADD CONSTRAINT "pickup_records_captain_id_users_id_fk" FOREIGN KEY ("captain_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meals" ADD CONSTRAINT "meals_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restaurant_quotes" ADD CONSTRAINT "restaurant_quotes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restaurant_quotes" ADD CONSTRAINT "restaurant_quotes_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry_groups" ADD CONSTRAINT "pantry_groups_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry_items" ADD CONSTRAINT "pantry_items_group_id_pantry_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."pantry_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rescue_items" ADD CONSTRAINT "rescue_items_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rescue_items" ADD CONSTRAINT "rescue_items_meal_id_meals_id_fk" FOREIGN KEY ("meal_id") REFERENCES "public"."meals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_idx" ON "audit_logs" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "event_menu_items_event_id_idx" ON "event_menu_items" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_menu_items_meal_id_idx" ON "event_menu_items" USING btree ("meal_id");--> statement-breakpoint
CREATE INDEX "events_organiser_id_idx" ON "events" USING btree ("organiser_id");--> statement-breakpoint
CREATE INDEX "meal_slots_event_id_idx" ON "meal_slots" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "event_batches_event_id_idx" ON "event_batches" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "orders_batch_id_idx" ON "orders" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "orders_restaurant_id_idx" ON "orders" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "participants_event_id_idx" ON "participants" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "participants_user_id_idx" ON "participants" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "participants_meal_id_idx" ON "participants" USING btree ("meal_id");--> statement-breakpoint
CREATE INDEX "payments_participant_id_idx" ON "payments" USING btree ("participant_id");--> statement-breakpoint
CREATE INDEX "pickup_passes_participant_id_idx" ON "pickup_passes" USING btree ("participant_id");--> statement-breakpoint
CREATE INDEX "pickup_passes_event_id_idx" ON "pickup_passes" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "pickup_records_pass_id_idx" ON "pickup_records" USING btree ("pass_id");--> statement-breakpoint
CREATE INDEX "pickup_records_captain_id_idx" ON "pickup_records" USING btree ("captain_id");--> statement-breakpoint
CREATE INDEX "meals_restaurant_id_idx" ON "meals" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "restaurant_quotes_event_id_idx" ON "restaurant_quotes" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "restaurant_quotes_restaurant_id_idx" ON "restaurant_quotes" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "pantry_groups_owner_id_idx" ON "pantry_groups" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "pantry_items_group_id_idx" ON "pantry_items" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "rescue_items_event_id_idx" ON "rescue_items" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "rescue_items_meal_id_idx" ON "rescue_items" USING btree ("meal_id");