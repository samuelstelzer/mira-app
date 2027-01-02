-- Inspect open evenings before installing new objects. The last confirmed boundary
-- is the earliest possible close. Only receipt-backed reductions may follow it.
LOCK TABLE app.characters, app.play_sessions, app.play_transitions, app.slot_spends, app.items IN SHARE ROW EXCLUSIVE MODE;
--> statement-breakpoint
DO $preflight$
DECLARE
  evening app.play_sessions%ROWTYPE;
  sheet app.characters%ROWTYPE;
  last_change app.play_transitions%ROWTYPE;
  receipt app.slot_spends%ROWTYPE;
  previous jsonb;
  document jsonb;
  revision bigint;
  pool text;
  path text[];
  inventory jsonb;
  versions jsonb;
BEGIN
  FOR evening IN SELECT * FROM app.play_sessions WHERE ended_at IS NULL LOOP
    SELECT * INTO STRICT sheet FROM app.characters WHERE id=evening.character_id;
    SELECT * INTO last_change FROM app.play_transitions WHERE session=evening.operation AND checkpoint IS NOT NULL ORDER BY position DESC LIMIT 1;
    previous := CASE WHEN FOUND THEN last_change.checkpoint ELSE evening.starting_state END;
    document := previous->'character';
    revision := (previous#>>'{revisions,character}')::bigint;
    SELECT coalesce(jsonb_object_agg(i.id,i.revision::text),'{}'),
      coalesce(jsonb_agg(jsonb_build_object('id',i.id,'definitionId',coalesce(i.compendium_entry_id,i.homebrew_entry_id::text),
        'origin',CASE WHEN i.homebrew_entry_id IS NULL THEN 'compendium' ELSE 'homebrew' END,
        'quantity',i.quantity,'equipped',i.equipped,'attuned',i.attuned) ORDER BY i.id),'[]')
    INTO versions,inventory FROM app.items i WHERE i.character_id=sheet.id;
    IF sheet.owner_id<>evening.owner_id OR previous->'items' IS DISTINCT FROM inventory OR
       previous#>'{revisions,items}' IS DISTINCT FROM versions OR jsonb_typeof(previous->'definitions') IS DISTINCT FROM 'array'
    THEN RAISE EXCEPTION 'Offener Spielabend ohne belegbare Historie. Besitz und Kontext vor erneutem Versuch klären.'; END IF;
    FOR receipt IN SELECT * FROM app.slot_spends
      WHERE session=evening.operation AND balance_index IS NOT NULL AND
        (last_change.position IS NULL OR occurred_at>last_change.occurred_at OR
         (occurred_at=last_change.occurred_at AND last_change.position%2=0))
      ORDER BY occurred_at,remaining DESC LOOP
      pool := CASE WHEN receipt.class_id IS NOT NULL THEN 'hitDice'
                   WHEN receipt.counter_source IS NOT NULL THEN 'counters' ELSE 'slotBalances' END;
      path := ARRAY[pool,receipt.balance_index::text,'remaining'];
      -- At a tied resume, the checkpoint may already include earlier reductions.
      -- Balances only decrease. The final revision and document must both match.
      CONTINUE WHEN receipt.occurred_at=last_change.occurred_at AND
        (document#>>path)::bigint<=receipt.remaining;
      IF last_change.position%2=1 OR receipt.occurred_at<evening.started_at OR
        document#>>path IS DISTINCT FROM (receipt.remaining::bigint+receipt.amount)::text
      THEN RAISE EXCEPTION 'Offener Spielabend ohne belegbare Historie. Buchungen vor erneutem Versuch klären.'; END IF;
      document := jsonb_set(document,path,to_jsonb(receipt.remaining),false);
      revision := revision+1;
    END LOOP;
    IF revision IS DISTINCT FROM sheet.revision OR document IS DISTINCT FROM (sheet.data || jsonb_build_object('name',sheet.name))
    THEN RAISE EXCEPTION 'Offener Spielabend ohne belegbare Historie. Änderungen vor erneutem Versuch klären.'; END IF;
  END LOOP;
END $preflight$;
--> statement-breakpoint
CREATE TABLE "app"."play_states" (
	"session" text NOT NULL,
	"position" bigint NOT NULL,
	"effective_at" timestamp with time zone NOT NULL,
	"state" jsonb NOT NULL,
	CONSTRAINT "play_states_session_position_pk" PRIMARY KEY("session","position")
);
--> statement-breakpoint
ALTER TABLE "app"."play_states" ADD CONSTRAINT "play_states_session_play_sessions_operation_fk" FOREIGN KEY ("session") REFERENCES "app"."play_sessions"("operation") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Store the authoritative inputs. Rule packages are immutable and addressed by version.
CREATE FUNCTION app.play_context(context_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
 SELECT jsonb_build_object('id',r.id,'revision',r.revision,
     'packages',coalesce((SELECT jsonb_object_agg(namespace,version) FROM app.rule_context_packages WHERE rule_context_id=r.id),'{}'),
     'ruleSet',(SELECT compendium_entry_id FROM app.rule_context_rule_sets WHERE rule_context_id=r.id),
     'homebrew',coalesce((SELECT jsonb_object_agg(h.id,h.revision) FROM homebrew.entries h WHERE h.rule_context_id=r.id),'{}')) FROM app.rule_contexts r WHERE r.id=context_id
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.play_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.play_context(uuid) TO mira_app;
--> statement-breakpoint
CREATE FUNCTION app.play_state(target uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $$
 SELECT jsonb_build_object(
   'character',c.data || jsonb_build_object('name',c.name),'schemaVersion',c.schema_version,
   'items',coalesce(inventory.items,'[]'),
   'revisions',jsonb_build_object('character',c.revision::text,'items',coalesce(inventory.revisions,'{}'),
     'context',encode(sha256(convert_to(app.play_context(c.rule_context_id)::text,'UTF8')),'hex')),
   'worldContext',NULL,
   'ruleContext',app.play_context(c.rule_context_id))
 FROM app.characters c JOIN app.rule_contexts r ON c.rule_context_id=r.id
 CROSS JOIN LATERAL (
   SELECT jsonb_object_agg(i.id,i.revision::text) revisions,
     jsonb_agg(jsonb_build_object('id',i.id,'definitionId',coalesce(i.compendium_entry_id,i.homebrew_entry_id::text),
       'origin',CASE WHEN i.homebrew_entry_id IS NULL THEN 'compendium' ELSE 'homebrew' END,
       'quantity',i.quantity,'equipped',i.equipped,'attuned',i.attuned) ORDER BY i.id) items
   FROM app.items i WHERE i.character_id=c.id
 ) inventory WHERE c.id=target
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.play_state(uuid) FROM PUBLIC;
-- Retain exactly the recorded context. A legacy evening has no earlier legal end.
INSERT INTO app.play_states
SELECT p.operation,0,greatest(p.started_at,(SELECT max(occurred_at) FROM app.play_transitions WHERE session=p.operation),
  (SELECT max(occurred_at) FROM app.slot_spends WHERE session=p.operation AND balance_index IS NOT NULL)),
  jsonb_set(jsonb_set(coalesce(t.checkpoint,p.starting_state),'{character}',c.data || jsonb_build_object('name',c.name)),
    '{revisions,character}',to_jsonb(c.revision::text))
FROM app.play_sessions p JOIN app.characters c ON c.id=p.character_id
LEFT JOIN LATERAL (SELECT checkpoint,occurred_at FROM app.play_transitions WHERE session=p.operation AND checkpoint IS NOT NULL ORDER BY position DESC LIMIT 1) t ON true
WHERE p.ended_at IS NULL;
--> statement-breakpoint
-- The integration fixture supplies its synthetic server time only on disposable databases.
CREATE FUNCTION app.play_clock() RETURNS timestamptz LANGUAGE sql VOLATILE
SET search_path = pg_catalog, pg_temp AS $$ SELECT clock_timestamp() $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.play_clock() FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.advance_character_revision() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  -- The spend trigger already supplies both the new revision and the receipt time.
  IF pg_trigger_depth()=1 OR NEW.revision = OLD.revision THEN NEW.updated_at := date_trunc('milliseconds',app.play_clock()); END IF;
  NEW.revision := OLD.revision+1;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE FUNCTION app.capture_play_state() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  target uuid;
  active app.play_sessions%ROWTYPE;
  at_time timestamptz;
  latest app.play_states%ROWTYPE;
  snapshot jsonb;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'play_sessions' THEN
      IF NOT isfinite(NEW.started_at) OR NEW.started_at>app.play_clock() OR NEW.last_activity_at<>NEW.started_at THEN
        RAISE EXCEPTION 'Invalid start' USING ERRCODE='23514';
      END IF;
      target := NEW.character_id;
      at_time := NEW.started_at;
    WHEN 'characters' THEN
      target := NEW.id;
      IF NEW.data IS DISTINCT FROM OLD.data THEN at_time := NEW.updated_at; END IF;
    WHEN 'items' THEN
      target := CASE WHEN TG_OP='DELETE' THEN OLD.character_id ELSE NEW.character_id END;
      IF TG_OP='UPDATE' AND NEW.character_id<>OLD.character_id THEN
        RAISE EXCEPTION 'Item transfer requires both histories' USING ERRCODE='23514';
      END IF;
    WHEN 'rule_contexts' THEN SELECT id INTO target FROM app.characters WHERE rule_context_id=NEW.id;
    ELSE
      SELECT id INTO target FROM app.characters WHERE rule_context_id=
        CASE WHEN TG_OP='DELETE' THEN OLD.rule_context_id ELSE NEW.rule_context_id END;
  END CASE;
  IF target IS NULL THEN RETURN NULL; END IF;
  PERFORM FROM app.characters WHERE id=target FOR UPDATE;
  SELECT * INTO active FROM app.play_sessions WHERE character_id=target AND ended_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF NOT EXISTS (SELECT FROM app.characters WHERE id=target AND owner_id=active.owner_id) THEN
    -- Revocation must not copy a new owner's inputs into a former owner's history.
    IF TG_TABLE_NAME<>'play_sessions' THEN RETURN NULL; END IF;
    RAISE EXCEPTION 'Character owner changed' USING ERRCODE='23514';
  END IF;
  SELECT * INTO latest FROM app.play_states WHERE session=active.operation ORDER BY position DESC LIMIT 1;
  snapshot := app.play_state(target);
  IF latest.state = snapshot THEN RETURN NULL; END IF;
  at_time := coalesce(at_time,app.play_clock());
  IF NOT isfinite(at_time) OR at_time < active.started_at OR at_time < latest.effective_at THEN
    RAISE EXCEPTION 'Non-monotonic change during play' USING ERRCODE='40001';
  END IF;
  -- Context and inventory writes need the same stale-snapshot barrier as transitions.
  IF latest.position IS NOT NULL THEN
    UPDATE app.play_states SET position=position WHERE session=active.operation AND position=0;
  END IF;
  INSERT INTO app.play_states VALUES(active.operation,coalesce(latest.position+1,0),at_time,snapshot);
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.capture_play_state() FROM PUBLIC;
CREATE TRIGGER capture_play_state AFTER INSERT ON app.play_sessions FOR EACH ROW EXECUTE FUNCTION app.capture_play_state();
CREATE TRIGGER capture_play_state AFTER UPDATE ON app.characters FOR EACH ROW EXECUTE FUNCTION app.capture_play_state();
CREATE TRIGGER capture_play_state AFTER INSERT OR UPDATE OR DELETE ON app.items FOR EACH ROW EXECUTE FUNCTION app.capture_play_state();
CREATE TRIGGER capture_play_state AFTER UPDATE ON app.rule_contexts FOR EACH ROW EXECUTE FUNCTION app.capture_play_state();
CREATE TRIGGER capture_play_state AFTER INSERT OR UPDATE OR DELETE ON app.rule_context_packages FOR EACH ROW EXECUTE FUNCTION app.capture_play_state();
CREATE TRIGGER capture_play_state AFTER INSERT OR UPDATE OR DELETE ON app.rule_context_rule_sets FOR EACH ROW EXECUTE FUNCTION app.capture_play_state();
--> statement-breakpoint
-- The same gate protects every applied resource, pause, resume and final boundary.
CREATE FUNCTION app.guard_play_action() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  active app.play_sessions%ROWTYPE;
  changes integer;
  boundary timestamptz;
  latest timestamptz;
BEGIN
  SELECT * INTO STRICT active FROM app.play_sessions WHERE operation=NEW.session;
  IF app.lock_character(active.owner_id,active.character_id) IS NULL THEN
    RAISE EXCEPTION 'Invalid character' USING ERRCODE='23514';
  END IF;
  SELECT * INTO STRICT active FROM app.play_sessions WHERE operation=NEW.session FOR UPDATE;
  -- A row lock alone cannot invalidate a repeatable-read snapshot. Mark each
  -- boundary on the private baseline without modifying the saved inputs.
  IF TG_TABLE_NAME='play_transitions' THEN
    UPDATE app.play_states SET position=position WHERE session=NEW.session AND position=0;
  ELSE
    PERFORM FROM app.play_states WHERE session=NEW.session AND position=0 FOR UPDATE;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing history' USING ERRCODE='40001'; END IF;
  SELECT count(*),max(occurred_at) INTO changes,boundary FROM app.play_transitions WHERE session=NEW.session;
  SELECT max(occurred_at) INTO latest FROM app.slot_spends WHERE session=NEW.session AND balance_index IS NOT NULL;
  IF NOT isfinite(NEW.occurred_at) OR NEW.occurred_at>app.play_clock() OR
     active.ended_at IS NOT NULL OR NEW.occurred_at < greatest(active.started_at,boundary,latest) THEN
    RAISE EXCEPTION 'Closed or superseded play interval' USING ERRCODE='40001';
  END IF;
  IF TG_TABLE_NAME='slot_spends' THEN
    IF NEW.balance_index IS NOT NULL AND changes%2<>0 THEN
      RAISE EXCEPTION 'Play is paused' USING ERRCODE='40001';
    END IF;
  ELSIF NEW.position>changes+1 THEN
    RAISE EXCEPTION 'Missing transition' USING ERRCODE='40001';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.guard_play_action() FROM PUBLIC;
CREATE TRIGGER verify_play_action BEFORE INSERT ON app.slot_spends FOR EACH ROW EXECUTE FUNCTION app.guard_play_action();
CREATE TRIGGER verify_play_action BEFORE INSERT ON app.play_transitions FOR EACH ROW EXECUTE FUNCTION app.guard_play_action();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.record_play_end() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  terminal app.play_transitions%ROWTYPE;
  duration numeric;
BEGIN
  SELECT * INTO terminal FROM app.play_transitions WHERE session=OLD.operation ORDER BY position DESC LIMIT 1;
  IF OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL OR terminal.occurred_at IS DISTINCT FROM NEW.ended_at
    OR terminal.checkpoint IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid close' USING ERRCODE='23514';
  END IF;
  SELECT sum(CASE WHEN position%2=1 THEN extract(epoch FROM (occurred_at-previous))*1000 ELSE 0 END)
  INTO duration FROM (
    SELECT position,occurred_at,lag(occurred_at,1,OLD.started_at) OVER (ORDER BY position) previous
    FROM app.play_transitions WHERE session=OLD.operation
  ) intervals;
  IF NEW.played_ms IS DISTINCT FROM duration THEN
    RAISE EXCEPTION 'Invalid play duration' USING ERRCODE='23514';
  END IF;
  SELECT state INTO STRICT NEW.ending_state FROM app.play_states
  WHERE session=OLD.operation AND effective_at<=NEW.ended_at ORDER BY position DESC LIMIT 1;
  RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE UPDATE (ended_at,played_ms,finish_reference) ON app.play_sessions FROM mira_app;
--> statement-breakpoint
DO $$ BEGIN
  IF has_any_column_privilege('mira_app','app.play_sessions','UPDATE') OR
     has_any_column_privilege('mira_app','app.play_states','SELECT,INSERT,UPDATE') OR
     has_table_privilege('mira_app','app.play_states','DELETE,TRUNCATE') THEN
    RAISE EXCEPTION 'Zieldatenbank ist nicht leer und die Spielrechte sind zu weit';
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION app.finish_play(account uuid,target uuid,evening text,expected jsonb,
  next_position integer,reference text,claim text,chosen timestamptz,duration bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  -- Inserting the final boundary takes the shared locks before touching the session.
  INSERT INTO app.play_transitions(session,position,operation,occurred_at) VALUES(evening,next_position,claim,chosen);
  IF expected IS DISTINCT FROM (app.play_state(target)->'revisions') OR chosen>app.play_clock() THEN
    RAISE EXCEPTION 'Stale finish' USING ERRCODE='40001';
  END IF;
  UPDATE app.play_sessions SET ended_at=chosen,played_ms=duration,finish_reference=reference
    WHERE operation=evening AND owner_id=account AND character_id=target AND ended_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown evening' USING ERRCODE='40001'; END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.finish_play(uuid,uuid,text,jsonb,integer,text,text,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.finish_play(uuid,uuid,text,jsonb,integer,text,text,timestamptz,bigint) TO mira_app;
