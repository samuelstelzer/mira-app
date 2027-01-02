ALTER TABLE "app"."slot_spends" DROP CONSTRAINT "spend_source";--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD COLUMN "counter_source" text;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD COLUMN "counter_key" text;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD COLUMN "link_key" text;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD CONSTRAINT "spend_source" CHECK (("app"."slot_spends"."counter_source" IS NULL AND "app"."slot_spends"."counter_key" IS NULL AND "app"."slot_spends"."link_key" IS NULL AND (("app"."slot_spends"."rank" IS NOT NULL AND "app"."slot_spends"."class_id" IS NULL AND "app"."slot_spends"."die" IS NULL AND "app"."slot_spends"."amount"=1) OR
 ("app"."slot_spends"."rank" IS NULL AND "app"."slot_spends"."pact_source_id" IS NULL AND "app"."slot_spends"."class_id" IS NOT NULL AND "app"."slot_spends"."class_id"<>'' AND "app"."slot_spends"."die" IS NOT NULL AND "app"."slot_spends"."die">0 AND "app"."slot_spends"."amount">0))) OR
 ("app"."slot_spends"."counter_source" IS NOT NULL AND "app"."slot_spends"."counter_source"<>'' AND "app"."slot_spends"."counter_key" IS NOT NULL AND "app"."slot_spends"."counter_key"<>'' AND ("app"."slot_spends"."link_key" IS NULL OR "app"."slot_spends"."link_key"<>'') AND "app"."slot_spends"."rank" IS NULL AND "app"."slot_spends"."class_id" IS NULL AND "app"."slot_spends"."die" IS NULL AND "app"."slot_spends"."pact_source_id" IS NULL AND "app"."slot_spends"."amount">0));
--> statement-breakpoint
GRANT INSERT (counter_source,counter_key,link_key) ON app.slot_spends TO mira_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.apply_slot_spend() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.balance_index IS NULL THEN RETURN NEW; END IF;
  IF NEW.counter_source IS NOT NULL THEN
    UPDATE app.characters c SET
      data=jsonb_set(c.data,ARRAY['counters',NEW.balance_index::text,'remaining'],to_jsonb(NEW.remaining),false),
      revision=c.revision+1, updated_at=NEW.occurred_at
    FROM app.play_sessions p
    WHERE p.operation=NEW.session AND c.id=p.character_id AND c.owner_id=p.owner_id
      AND (SELECT count(*) FROM app.play_transitions WHERE session=p.operation)%2=0
      AND EXISTS (
        SELECT FROM (VALUES (c.data->'counters'->NEW.balance_index)) AS selected(pool)
        WHERE pool->>'sourceId'=NEW.counter_source AND pool->>'key'=NEW.counter_key
          AND pool->>'remaining'=(NEW.remaining::bigint+NEW.amount)::text
          AND (pool->>'maximum')::bigint>=NEW.remaining::bigint+NEW.amount
          AND NEW.remaining>=coalesce((pool->>'minimum')::bigint,0)
          AND (NEW.link_key IS NULL OR EXISTS (
            SELECT FROM jsonb_array_elements(pool->'links') AS link
            WHERE link->>'key'=NEW.link_key AND link->>'cost'=NEW.amount::text
          ))
      );
  ELSIF NEW.class_id IS NOT NULL THEN
    UPDATE app.characters c SET
      data=jsonb_set(c.data,ARRAY['hitDice',NEW.balance_index::text,'remaining'],to_jsonb(NEW.remaining),false),
      revision=c.revision+1, updated_at=NEW.occurred_at
    FROM app.play_sessions p
    WHERE p.operation=NEW.session AND c.id=p.character_id AND c.owner_id=p.owner_id
      AND c.data->'hitDice'->NEW.balance_index->>'classId'=NEW.class_id
      AND c.data->'hitDice'->NEW.balance_index->>'die'=NEW.die::text
      AND c.data->'hitDice'->NEW.balance_index->>'remaining'=(NEW.remaining::bigint+NEW.amount)::text
      AND (SELECT count(*) FROM app.play_transitions WHERE session=p.operation)%2=0;
  ELSE
    UPDATE app.characters c SET
      data=jsonb_set(c.data,ARRAY['slotBalances',NEW.balance_index::text,'remaining'],to_jsonb(NEW.remaining),false),
      revision=c.revision+1, updated_at=NEW.occurred_at
    FROM app.play_sessions p
    WHERE p.operation=NEW.session AND c.id=p.character_id AND c.owner_id=p.owner_id
      AND c.data->'slotBalances'->NEW.balance_index->>'rank'=NEW.rank::text
      AND (c.data->'slotBalances'->NEW.balance_index->>'pactSourceId') IS NOT DISTINCT FROM NEW.pact_source_id
      AND c.data->'slotBalances'->NEW.balance_index->>'remaining'=(NEW.remaining+1)::text;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Resource balance changed' USING ERRCODE='40001'; END IF;
  RETURN NEW;
END $$;
