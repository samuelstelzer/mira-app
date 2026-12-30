CREATE OR REPLACE FUNCTION app.set_equipped(owner_arg uuid, character_arg uuid, item_arg uuid, equipped_arg boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    context_id uuid;
    target_data jsonb;
BEGIN
    SELECT c.rule_context_id INTO context_id FROM app.characters c JOIN app.rule_contexts r ON c.rule_context_id=r.id
        WHERE c.id=character_arg AND c.owner_id=owner_arg FOR SHARE;
    IF NOT FOUND OR equipped_arg IS NULL THEN RETURN false; END IF;
    -- Lock in copy order so a change to any contributor invalidates a concurrent repeatable-read snapshot.
    PERFORM FROM app.items WHERE character_id=character_arg ORDER BY id FOR UPDATE;
    PERFORM FROM homebrew.entries h JOIN app.items i ON h.id=i.homebrew_entry_id
        WHERE i.character_id=character_arg AND h.rule_context_id=context_id ORDER BY h.id FOR SHARE OF h;
    PERFORM FROM app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version)
        JOIN app.items i ON i.compendium_entry_id=e.entry_id
        WHERE p.rule_context_id=context_id AND i.character_id=character_arg FOR SHARE OF p,e;
    SELECT coalesce(h.data,e.data) INTO target_data FROM app.items i
        LEFT JOIN homebrew.entries h ON h.id=i.homebrew_entry_id AND h.rule_context_id=context_id AND h.type='item'
        LEFT JOIN compendium.entry_identities d ON d.id=i.compendium_entry_id AND d.type='item'
        LEFT JOIN (app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version))
          ON p.rule_context_id=context_id AND e.entry_id=d.id
        WHERE i.id=item_arg AND i.character_id=character_arg AND i.quantity=1 AND i.equipped<>equipped_arg;
    IF target_data IS NULL OR NOT coalesce(target_data->'spells'='[]'::jsonb AND (
        (jsonb_typeof(target_data->'speedBonusFeet')='number'
            AND target_data - ARRAY['spells','speedBonusFeet','translations']='{}'::jsonb)
        OR ((jsonb_typeof(target_data->'armorClass')='object' OR target_data ? 'armorClassBonus')
            AND (NOT target_data ? 'armorClass' OR jsonb_typeof(target_data->'armorClass')='object')
            AND (NOT target_data ? 'armorClassBonus' OR jsonb_typeof(target_data->'armorClassBonus')='number')
            AND target_data - ARRAY['spells','armorClass','armorClassBonus','translations']='{}'::jsonb)
    ),false) THEN RETURN false; END IF;
    IF equipped_arg AND target_data ? 'armorClass' AND EXISTS (
        SELECT FROM app.items i
        LEFT JOIN homebrew.entries h ON h.id=i.homebrew_entry_id AND h.rule_context_id=context_id
        LEFT JOIN (app.rule_context_packages p JOIN compendium.package_entries e USING(namespace,version))
          ON p.rule_context_id=context_id AND e.entry_id=i.compendium_entry_id
        WHERE i.character_id=character_arg AND i.equipped AND coalesce(h.data,e.data) ? 'armorClass'
    ) THEN RETURN false; END IF;
    UPDATE app.items SET equipped=equipped_arg, revision=revision+1, updated_at=clock_timestamp()
        WHERE id=item_arg AND character_id=character_arg;
    RETURN FOUND;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.set_equipped(uuid,uuid,uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.set_equipped(uuid,uuid,uuid,boolean) TO mira_app;
--> statement-breakpoint
COMMENT ON FUNCTION app.set_equipped(uuid,uuid,uuid,boolean) IS 'Equipment with exclusive armor formula';
