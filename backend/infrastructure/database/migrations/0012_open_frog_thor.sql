CREATE TABLE "app"."play_transitions" (
	"session" text NOT NULL,
	"position" integer NOT NULL,
	"operation" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "play_transitions_session_position_pk" PRIMARY KEY("session","position"),
	CONSTRAINT "play_transitions_operation_unique" UNIQUE("operation"),
	CONSTRAINT "positive_position" CHECK ("app"."play_transitions"."position">0)
);
--> statement-breakpoint
ALTER TABLE "app"."play_transitions" ADD CONSTRAINT "play_transitions_session_play_sessions_operation_fk" FOREIGN KEY ("session") REFERENCES "app"."play_sessions"("operation") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT SELECT (session,position,operation,occurred_at), INSERT (session,position,operation,occurred_at)
ON app.play_transitions TO mira_app;
