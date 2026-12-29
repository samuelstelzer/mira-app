ALTER TABLE "app"."account_profiles" ADD COLUMN "player" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "app"."account_profiles" ADD COLUMN "dungeon_master" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
GRANT SELECT (account_id,display_name,player,dungeon_master) ON app.account_profiles TO mira_app;
