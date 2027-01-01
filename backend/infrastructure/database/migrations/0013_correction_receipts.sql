CREATE TABLE "app"."correction_receipts" (
	"owner_id" uuid NOT NULL,
	"operation" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"outcome" text NOT NULL,
	CONSTRAINT "correction_receipts_owner_id_operation_pk" PRIMARY KEY("owner_id","operation"),
	CONSTRAINT "correction_outcome" CHECK ("app"."correction_receipts"."outcome" IN ('saved','invalid','conflict'))
);
--> statement-breakpoint
ALTER TABLE "app"."correction_receipts" ADD CONSTRAINT "correction_receipts_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT SELECT (owner_id,operation,fingerprint,outcome), INSERT (owner_id,operation,fingerprint,outcome) ON app.correction_receipts TO mira_app;
--> statement-breakpoint
GRANT SELECT (revision), UPDATE (data) ON app.characters TO mira_app;
--> statement-breakpoint
CREATE FUNCTION app.advance_character_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.revision := OLD.revision + 1;
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.advance_character_revision() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER advance_character_revision BEFORE UPDATE OF data ON app.characters
FOR EACH ROW WHEN (OLD.data IS DISTINCT FROM NEW.data)
EXECUTE FUNCTION app.advance_character_revision();
