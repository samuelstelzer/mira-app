ALTER TABLE "app"."sign_in_sessions" ADD COLUMN "return_from" text;
--> statement-breakpoint
GRANT SELECT (return_from), UPDATE (return_from) ON app.sign_in_sessions TO mira_app;
--> statement-breakpoint
CREATE FUNCTION app.end_suspended_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.id::text,1));
    UPDATE app.sign_in_sessions SET last_active_at='-infinity', return_from=NULL
    WHERE account_id=NEW.id AND last_active_at <> '-infinity';
    RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.end_suspended_sessions() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER end_suspended_sessions AFTER UPDATE OF suspended ON app.accounts
FOR EACH ROW WHEN (NEW.suspended AND NOT OLD.suspended)
EXECUTE FUNCTION app.end_suspended_sessions();
--> statement-breakpoint
UPDATE app.sign_in_sessions SET last_active_at='-infinity'
WHERE account_id IN (SELECT id FROM app.accounts WHERE suspended) AND last_active_at <> '-infinity';
