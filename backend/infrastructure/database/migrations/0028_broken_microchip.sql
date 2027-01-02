CREATE TABLE "app"."slot_spends" (
	"session" text NOT NULL,
	"action" uuid NOT NULL,
	"proposal" text NOT NULL,
	"rank" integer NOT NULL,
	"pact_source_id" text,
	"remaining" integer NOT NULL,
	"balance_index" integer,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "slot_spends_session_action_pk" PRIMARY KEY("session","action"),
	CONSTRAINT "slot_rank" CHECK ("app"."slot_spends"."rank" BETWEEN 1 AND 9),
	CONSTRAINT "slot_amount" CHECK ("app"."slot_spends"."remaining">=0 AND "app"."slot_spends"."balance_index">=0)
);
--> statement-breakpoint
ALTER TABLE "app"."slot_spends" ADD CONSTRAINT "slot_spends_session_play_sessions_operation_fk" FOREIGN KEY ("session") REFERENCES "app"."play_sessions"("operation") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- Only a matching receipt can decrement a balance. Rejections have no index.
CREATE FUNCTION app.apply_slot_spend() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.balance_index IS NULL THEN RETURN NEW; END IF;
  UPDATE app.characters c SET
    data=jsonb_set(c.data,ARRAY['slotBalances',NEW.balance_index::text,'remaining'],to_jsonb(NEW.remaining),false),
    revision=c.revision+1, updated_at=NEW.occurred_at
  FROM app.play_sessions p
  WHERE p.operation=NEW.session AND c.id=p.character_id AND c.owner_id=p.owner_id
    AND c.data->'slotBalances'->NEW.balance_index->>'rank'=NEW.rank::text
    AND (c.data->'slotBalances'->NEW.balance_index->>'pactSourceId') IS NOT DISTINCT FROM NEW.pact_source_id
    AND c.data->'slotBalances'->NEW.balance_index->>'remaining'=(NEW.remaining+1)::text;
  IF NOT FOUND THEN RAISE EXCEPTION 'Slot balance changed' USING ERRCODE='40001'; END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.apply_slot_spend() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER apply_slot_spend AFTER INSERT ON app.slot_spends
FOR EACH ROW EXECUTE FUNCTION app.apply_slot_spend();
--> statement-breakpoint
GRANT SELECT (session,action,proposal,balance_index,occurred_at),
INSERT (session,action,proposal,rank,pact_source_id,remaining,balance_index,occurred_at)
ON app.slot_spends TO mira_app;
