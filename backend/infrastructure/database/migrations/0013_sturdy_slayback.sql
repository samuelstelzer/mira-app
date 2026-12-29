ALTER TABLE "app"."play_sessions" DROP CONSTRAINT "play_sessions_character_id_unique";--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD COLUMN "ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD COLUMN "played_ms" bigint;--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD COLUMN "finish_reference" text;--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD COLUMN "ending_state" jsonb;--> statement-breakpoint
ALTER TABLE "app"."play_transitions" ADD COLUMN "checkpoint" jsonb;--> statement-breakpoint
CREATE UNIQUE INDEX "one_open_evening" ON "app"."play_sessions" USING btree ("character_id") WHERE "app"."play_sessions"."ended_at" IS NULL;--> statement-breakpoint
ALTER TABLE "app"."play_sessions" ADD CONSTRAINT "play_finish" CHECK (num_nonnulls("app"."play_sessions"."ended_at","app"."play_sessions"."played_ms","app"."play_sessions"."finish_reference","app"."play_sessions"."ending_state") IN (0,4)
      AND ("app"."play_sessions"."ended_at" IS NULL OR ("app"."play_sessions"."ended_at">="app"."play_sessions"."started_at" AND "app"."play_sessions"."played_ms" BETWEEN 0 AND extract(epoch FROM ("app"."play_sessions"."ended_at"-"app"."play_sessions"."started_at"))*1000)));
--> statement-breakpoint
-- Copy the last recorded state without exposing historical documents to the runtime.
CREATE FUNCTION app.record_play_end() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
    IF OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL THEN
        RAISE EXCEPTION 'Invalid session close' USING ERRCODE='23514';
    END IF;
    SELECT checkpoint INTO NEW.ending_state FROM app.play_transitions
    WHERE session=OLD.operation AND occurred_at<=NEW.ended_at AND checkpoint IS NOT NULL
    ORDER BY position DESC LIMIT 1;
    NEW.ending_state := jsonb_build_object('worldContext',NULL) || coalesce(NEW.ending_state,OLD.starting_state);
    RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.record_play_end() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER record_play_end BEFORE UPDATE OF ended_at,played_ms,finish_reference ON app.play_sessions
FOR EACH ROW EXECUTE FUNCTION app.record_play_end();
--> statement-breakpoint
GRANT SELECT (ended_at,played_ms,finish_reference), UPDATE (ended_at,played_ms,finish_reference)
ON app.play_sessions TO mira_app;
--> statement-breakpoint
GRANT INSERT (checkpoint) ON app.play_transitions TO mira_app;
