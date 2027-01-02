CREATE TABLE "app"."play_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"character_id" uuid NOT NULL,
	"operation" text NOT NULL,
	"number" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"last_activity_at" timestamp with time zone NOT NULL,
	"starting_state" jsonb NOT NULL,
	CONSTRAINT "play_sessions_character_id_unique" UNIQUE("character_id"),
	CONSTRAINT "play_sessions_operation_unique" UNIQUE("operation"),
	CONSTRAINT "play_number" UNIQUE("owner_id","number"),
	CONSTRAINT "positive_number" CHECK ("app"."play_sessions"."number">0),
	CONSTRAINT "play_time" CHECK ("app"."play_sessions"."last_activity_at">="app"."play_sessions"."started_at")
);
--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD CONSTRAINT "play_sessions_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD CONSTRAINT "play_sessions_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "app"."characters"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT SELECT (revision) ON app.characters, app.items TO mira_app;
--> statement-breakpoint
GRANT SELECT (owner_id,character_id,operation,number,started_at,last_activity_at),
      INSERT (owner_id,character_id,operation,number,started_at,last_activity_at,starting_state)
ON app.play_sessions TO mira_app;
