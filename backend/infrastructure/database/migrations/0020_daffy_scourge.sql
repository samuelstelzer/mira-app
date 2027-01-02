CREATE TABLE "app"."count_receipts" (
	"owner_id" uuid NOT NULL,
	"operation" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"outcome" text NOT NULL,
	CONSTRAINT "count_receipts_owner_id_operation_pk" PRIMARY KEY("owner_id","operation"),
	CONSTRAINT "count_outcome" CHECK ("app"."count_receipts"."outcome" in ('saved','conflict','unavailable','invalid'))
);
--> statement-breakpoint
ALTER TABLE "app"."count_receipts" ADD CONSTRAINT "count_receipts_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "app"."accounts" ADD COLUMN "count_seed" uuid DEFAULT gen_random_uuid() NOT NULL;
--> statement-breakpoint
GRANT SELECT (count_seed) ON app.accounts TO mira_app;
GRANT SELECT (revision) ON app.items TO mira_app;
GRANT SELECT (owner_id,operation,fingerprint,outcome), INSERT (owner_id,operation,fingerprint,outcome) ON app.count_receipts TO mira_app;
--> statement-breakpoint
-- Called after resolving the definition and checking the basis in the same repeatable-read transaction.
CREATE FUNCTION app.correct_stack(owner_id_arg uuid, character_arg uuid, item_arg uuid, total integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    context_id uuid;
    own_id uuid;
    published_id text;
BEGIN
    SELECT c.rule_context_id, i.homebrew_entry_id, i.compendium_entry_id
    INTO context_id,own_id,published_id FROM app.characters c JOIN app.items i ON i.character_id=c.id
    WHERE c.id=character_arg AND c.owner_id=owner_id_arg AND i.id=item_arg AND NOT i.equipped AND NOT i.attuned
    FOR SHARE OF c FOR UPDATE OF i;
    IF NOT FOUND OR total IS NULL OR total<0 THEN RETURN false; END IF;
    PERFORM FROM app.rule_contexts WHERE id=context_id FOR SHARE;
    IF own_id IS NOT NULL THEN
        PERFORM FROM homebrew.entries WHERE id=own_id AND rule_context_id=context_id AND type='item'
            AND data @> '{"stackable":true}' FOR SHARE;
    ELSE
        PERFORM FROM app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version)
            WHERE p.rule_context_id=context_id AND e.entry_id=published_id AND e.data @> '{"stackable":true}' FOR SHARE;
    END IF;
    IF NOT FOUND THEN RETURN false; END IF;
    IF total=0 THEN
        DELETE FROM app.items WHERE id=item_arg;
    ELSE
        UPDATE app.items SET quantity=total, revision=revision+1, updated_at=clock_timestamp()
        WHERE id=item_arg AND quantity<>total;
    END IF;
    RETURN true;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.correct_stack(uuid,uuid,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.correct_stack(uuid,uuid,uuid,integer) TO mira_app;
