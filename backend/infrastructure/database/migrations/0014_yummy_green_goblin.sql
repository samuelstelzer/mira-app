ALTER TABLE "app"."slot_spends" ALTER COLUMN "rank" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD COLUMN "class_id" text;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD COLUMN "die" integer;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD COLUMN "amount" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD CONSTRAINT "spend_source" CHECK (("app"."slot_spends"."rank" IS NOT NULL AND "app"."slot_spends"."class_id" IS NULL AND "app"."slot_spends"."die" IS NULL AND "app"."slot_spends"."amount"=1) OR
 ("app"."slot_spends"."rank" IS NULL AND "app"."slot_spends"."pact_source_id" IS NULL AND "app"."slot_spends"."class_id" IS NOT NULL AND "app"."slot_spends"."class_id"<>'' AND "app"."slot_spends"."die" IS NOT NULL AND "app"."slot_spends"."die">0 AND "app"."slot_spends"."amount">0));
--> statement-breakpoint
GRANT INSERT (class_id,die,amount) ON app.slot_spends TO mira_app;
--> statement-breakpoint
-- Preserve the unique action namespace across resource types.
CREATE OR REPLACE FUNCTION app.apply_slot_spend() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.balance_index IS NULL THEN RETURN NEW; END IF;
  IF NEW.class_id IS NOT NULL THEN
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
