CREATE FUNCTION app.create_copy(owner_arg uuid, character_arg uuid, own_arg uuid, published_arg text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    context_id uuid;
    created_id uuid;
BEGIN
    IF num_nonnulls(own_arg,published_arg)<>1 THEN RETURN NULL; END IF;
    SELECT c.rule_context_id INTO context_id FROM app.characters c JOIN app.rule_contexts r ON c.rule_context_id=r.id
        WHERE c.id=character_arg AND c.owner_id=owner_arg FOR SHARE;
    IF NOT FOUND THEN RETURN NULL; END IF;
    IF own_arg IS NOT NULL THEN
        PERFORM FROM homebrew.entries WHERE rule_context_id=context_id AND id=own_arg AND type='item'
            AND data->'spells'='[]'::jsonb
            AND coalesce(data->'stackable','false'::jsonb)='false'::jsonb
            AND data#>>'{translations,de,name}' <> ''
            AND data - ARRAY['spells','stackable','translations'] = '{}'::jsonb FOR SHARE;
    ELSE
        PERFORM FROM app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version)
            JOIN compendium.entry_identities i ON i.id=e.entry_id
            WHERE p.rule_context_id=context_id AND e.entry_id=published_arg AND i.type='item'
            AND i.edition IS NOT NULL AND e.data->'spells'='[]'::jsonb
            AND coalesce(e.data->'stackable','false'::jsonb)='false'::jsonb
            AND e.data#>>'{translations,de,name}' <> ''
            AND e.data - ARRAY['spells','stackable','translations'] = '{}'::jsonb FOR SHARE;
    END IF;
    IF NOT FOUND THEN RETURN NULL; END IF;
    INSERT INTO app.items(id,character_id,homebrew_entry_id,compendium_entry_id,quantity,equipped,attuned)
        VALUES(gen_random_uuid(),character_arg,own_arg,published_arg,1,false,false) RETURNING id INTO created_id;
    RETURN created_id;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.create_copy(uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.create_copy(uuid,uuid,uuid,text) TO mira_app;
