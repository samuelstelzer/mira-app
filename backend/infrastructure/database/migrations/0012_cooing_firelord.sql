ALTER TABLE "app"."count_receipts" ADD COLUMN "created_item" uuid;--> statement-breakpoint
ALTER TABLE "app"."items" ADD COLUMN "local_name" text;
--> statement-breakpoint
GRANT SELECT (local_name) ON app.items TO mira_app;
GRANT SELECT (created_item), INSERT (created_item) ON app.count_receipts TO mira_app;
--> statement-breakpoint
CREATE FUNCTION app.create_stack(owner_arg uuid, character_arg uuid, own_arg uuid, published_arg text, amount integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    context_id uuid;
    created_id uuid;
BEGIN
    IF num_nonnulls(own_arg,published_arg)<>1 OR amount IS NULL OR amount<1 THEN RETURN NULL; END IF;
    SELECT c.rule_context_id INTO context_id FROM app.characters c JOIN app.rule_contexts r ON c.rule_context_id=r.id
        WHERE c.id=character_arg AND c.owner_id=owner_arg FOR SHARE;
    IF NOT FOUND THEN RETURN NULL; END IF;
    IF own_arg IS NOT NULL THEN
        PERFORM FROM homebrew.entries WHERE rule_context_id=context_id AND id=own_arg AND type='item'
            AND data @> '{"stackable":true,"spells":[]}' FOR SHARE;
    ELSE
        PERFORM FROM app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version)
            JOIN compendium.entry_identities i ON i.id=e.entry_id
            WHERE p.rule_context_id=context_id AND e.entry_id=published_arg AND i.type='item'
            AND e.data @> '{"stackable":true,"spells":[]}' FOR SHARE;
    END IF;
    IF NOT FOUND THEN RETURN NULL; END IF;
    INSERT INTO app.items(id,character_id,homebrew_entry_id,compendium_entry_id,quantity,equipped,attuned)
        VALUES(gen_random_uuid(),character_arg,own_arg,published_arg,amount,false,false) RETURNING id INTO created_id;
    RETURN created_id;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.create_stack(uuid,uuid,uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.create_stack(uuid,uuid,uuid,text,integer) TO mira_app;
