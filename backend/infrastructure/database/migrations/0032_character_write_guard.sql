-- Character documents contain play balances as well as editable sheet inputs.
REVOKE UPDATE (data) ON app.characters FROM mira_app;
REVOKE INSERT (owner_id,operation,fingerprint,outcome) ON app.correction_receipts FROM mira_app;
--> statement-breakpoint
DO $$ BEGIN
  IF has_any_column_privilege('mira_app','app.characters','UPDATE') OR
     has_any_column_privilege('mira_app','app.correction_receipts','INSERT,UPDATE') THEN
    RAISE EXCEPTION 'Zieldatenbank ist nicht leer und die Korrekturrechte sind zu weit';
  END IF;
END $$;
--> statement-breakpoint
-- SELECT FOR UPDATE also requires UPDATE rights. Keep those with the owner.
CREATE FUNCTION app.lock_character(account uuid, target uuid) RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT revision FROM app.characters WHERE id=target AND owner_id=account FOR UPDATE
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.lock_character(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.lock_character(uuid,uuid) TO mira_app;
--> statement-breakpoint
CREATE FUNCTION app.correct_character(account uuid, target uuid, expected bigint,
  request jsonb, patch jsonb, result text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  actual bigint;
  original jsonb;
  changed jsonb;
  operation_id uuid := (request->>'operation')::uuid;
  change jsonb := request->'change';
  edit jsonb := change->'edit';
  prior app.correction_receipts%ROWTYPE;
  signature text;
  entries jsonb;
  idx integer;
  choice jsonb := change->'choice';
  selection jsonb;
  answers jsonb;
  path jsonb := change->'specialization';
  increase jsonb := change->'increase';
  previous jsonb;
  proposed jsonb;
BEGIN
  actual := app.lock_character(account,target);
  IF actual IS NULL THEN RETURN 'denied'; END IF;
  -- Match the original API fingerprint, including receipts from before the guard.
  signature := encode(sha256(convert_to(jsonb_build_array(
    encode(sha256(convert_to('character:'||target::text,'UTF8')),'hex'),request)::text,'UTF8')),'hex');
  SELECT * INTO prior FROM app.correction_receipts WHERE owner_id=account AND operation=operation_id;
  IF FOUND THEN
    RETURN CASE WHEN signature=prior.fingerprint THEN prior.outcome ELSE 'conflict' END;
  END IF;
  IF actual IS DISTINCT FROM expected THEN result := 'conflict'; END IF;
  IF result='saved' THEN
    result := 'invalid';
    <<validate_patch>>
    BEGIN
    IF operation_id IS NULL OR jsonb_typeof(request) IS DISTINCT FROM 'object' OR
       (request->>'basis') IS NULL OR request->>'basis' !~ '^[0-9a-f]{64}$' OR
       request - ARRAY['operation','basis','change'] <> '{}' THEN EXIT validate_patch; END IF;
    SELECT data INTO STRICT original FROM app.characters WHERE id=target AND owner_id=account;
    IF jsonb_typeof(patch) IS DISTINCT FROM 'object' OR jsonb_typeof(change) IS DISTINCT FROM 'object' THEN
      EXIT validate_patch;
    END IF;
    CASE change->>'kind'
    WHEN 'training' THEN
      IF change - ARRAY['kind','edit'] <> '{}' OR jsonb_typeof(edit) IS DISTINCT FROM 'object'
         OR edit - ARRAY['action','id','value'] <> '{}' THEN EXIT validate_patch; END IF;
      IF edit->>'action' IS DISTINCT FROM 'remove' AND (
         jsonb_typeof(edit->'value') IS DISTINCT FROM 'object' OR
         (edit->'value') - ARRAY['target','rank','category','source'] <> '{}' OR
         NOT coalesce(edit#>>'{value,category}' IN ('skill','save','tool','other','language'),false) OR
         NOT coalesce(edit#>>'{value,rank}' IN ('none','half','trained','expertise'),false) OR
         jsonb_typeof(edit#>'{value,target}') IS DISTINCT FROM 'string' OR
         length(edit#>>'{value,target}') NOT BETWEEN 1 AND 120 OR
         edit#>>'{value,target}' ~ '^[[:space:]]|[[:space:]]$' OR
         (edit#>>'{value,category}' IN ('save','language','other') AND edit#>>'{value,rank}'<>'trained') OR
         (edit#>>'{value,category}'='save' AND edit#>>'{value,target}' NOT IN ('strength','dexterity','constitution','intelligence','wisdom','charisma')) OR
         (edit#>>'{value,category}'='skill' AND edit#>>'{value,target}' NOT IN ('acrobatics','animalHandling','arcana','athletics','deception','history','insight','intimidation','investigation','medicine','nature','perception','performance','persuasion','religion','sleightOfHand','stealth','survival')) OR
         length(edit#>>'{value,source}') NOT BETWEEN 1 AND 120 OR
         edit#>>'{value,source}' ~ '^[[:space:]]|[[:space:]]$' OR
         (edit->'value' ? 'source' AND jsonb_typeof(edit#>'{value,source}')<>'string'))
      THEN EXIT validate_patch; END IF;
      entries := coalesce(original#>'{training,entries}','[]');
      IF edit->>'action' IN ('record','gain') THEN
        entries := entries || jsonb_build_array((edit->'value') ||
          jsonb_build_object('id',operation_id,'acquired',edit->>'action'='gain'));
      ELSE
        SELECT ordinality::int-1 INTO idx FROM jsonb_array_elements(entries) WITH ORDINALITY
          WHERE value->>'id'=edit->>'id';
        IF idx IS NULL THEN EXIT validate_patch; END IF;
        IF edit->>'action'='remove' THEN
          entries := entries - idx;
        ELSIF edit->>'action'='correct' THEN
          entries := jsonb_set(entries,ARRAY[idx::text],(edit->'value') ||
            jsonb_build_object('id',edit->>'id','acquired',entries->idx->'acquired'));
        ELSE EXIT validate_patch;
        END IF;
      END IF;
      IF EXISTS (SELECT FROM jsonb_array_elements(entries) GROUP BY value->>'id' HAVING count(*)>1)
        OR EXISTS (SELECT FROM jsonb_array_elements(entries) GROUP BY value->>'category',lower(normalize(value->>'target')) HAVING count(*)>1)
      THEN EXIT validate_patch; END IF;
      IF patch IS DISTINCT FROM jsonb_build_object('training',jsonb_build_object(
        'entries',entries,'grants',coalesce(original#>'{training,grants}','[]'))) THEN EXIT validate_patch; END IF;
    WHEN 'scores' THEN
      IF change - 'kind' IS DISTINCT FROM patch OR
         (NOT original ? 'kind' AND NOT (patch->'baseAbilities') ?& ARRAY['strength','dexterity','constitution','intelligence','wisdom','charisma']) OR
         (patch ? 'armorAdjustment' AND patch->'armorAdjustment'<>'null' AND (
           original ? 'kind' OR jsonb_typeof(patch->'armorAdjustment')<>'object' OR
           (patch->'armorAdjustment') - ARRAY['kind','value','source'] <> '{}' OR
           NOT coalesce(patch#>>'{armorAdjustment,kind}' IN ('total','modifier'),false) OR
           jsonb_typeof(patch#>'{armorAdjustment,value}') IS DISTINCT FROM 'number' OR
           patch#>>'{armorAdjustment,value}' !~ '^-?[0-9]+$' OR
           abs((patch#>>'{armorAdjustment,value}')::numeric)>9007199254740991 OR
           length(patch#>>'{armorAdjustment,source}') NOT BETWEEN 1 AND 120 OR
           patch#>>'{armorAdjustment,source}' ~ '^[[:space:]]|[[:space:]]$' OR
           (patch->'armorAdjustment' ? 'source' AND jsonb_typeof(patch#>'{armorAdjustment,source}')<>'string')))
      THEN EXIT validate_patch; END IF;
      IF patch - ARRAY['baseAbilities','armorAdjustment'] <> '{}' OR
         jsonb_typeof(patch->'baseAbilities') IS DISTINCT FROM 'object' OR
         patch->'baseAbilities' IS DISTINCT FROM change->'baseAbilities' OR
         patch->'armorAdjustment' IS DISTINCT FROM change->'armorAdjustment' THEN EXIT validate_patch; END IF;
    WHEN 'origin' THEN
      IF change - ARRAY['kind','choice'] <> '{}' OR jsonb_typeof(choice) IS DISTINCT FROM 'object' OR
         choice - ARRAY['creationRules','speciesId','backgroundId','increases','featId'] <> '{}' OR
         jsonb_typeof(choice->'creationRules') IS DISTINCT FROM 'string' OR
         choice->>'speciesId'='' OR choice->>'backgroundId'='' OR choice->>'featId'='' OR
         NOT coalesce(choice->>'creationRules' IN ('2014','2024'),false) OR
         jsonb_typeof(choice->'speciesId') IS DISTINCT FROM 'string' OR
         jsonb_typeof(choice->'backgroundId') IS DISTINCT FROM 'string' OR
         jsonb_typeof(choice->'increases') IS DISTINCT FROM 'object' OR
         (choice ? 'featId' AND jsonb_typeof(choice->'featId')<>'string')
      THEN EXIT validate_patch; END IF;
      selection := CASE WHEN choice->'increases'='{}' THEN '{}'::jsonb
        ELSE jsonb_build_object('selections',jsonb_build_object('abilityScoreIncrease',choice->'increases')) END;
      IF patch IS DISTINCT FROM jsonb_build_object('origin',jsonb_build_object(
        'creationRules',choice->'creationRules',
        'species',jsonb_build_object('speciesId',choice->'speciesId') ||
          CASE WHEN choice->>'creationRules'='2014' THEN selection ELSE '{}' END,
        'background',jsonb_build_object('backgroundId',choice->'backgroundId') ||
          CASE WHEN choice ? 'featId' THEN jsonb_build_object('featId',choice->'featId') ELSE '{}' END ||
          CASE WHEN choice->>'creationRules'='2024' THEN selection ELSE '{}' END))
      THEN EXIT validate_patch; END IF;
    WHEN 'levels','gain' THEN
      IF patch - 'levels' <> '{}' OR jsonb_typeof(patch->'levels') IS DISTINCT FROM 'array' OR
         jsonb_array_length(patch->'levels') < coalesce(jsonb_array_length(original->'levels'),0)
      THEN EXIT validate_patch; END IF;
      IF change->>'kind'='gain' AND
         ((patch->'levels') - (-1) IS DISTINCT FROM original->'levels' OR
          (patch->'levels'->(-1)) - 'hitPointRollAdjustment' IS DISTINCT FROM change->'level')
      THEN EXIT validate_patch; END IF;
      IF change->>'kind'='gain' THEN
        IF change - ARRAY['kind','level'] <> '{}' OR
           (change->'level') - ARRAY['id','classId','hitPointMethod','hitPointRoll'] <> '{}' OR
           jsonb_typeof(patch->'levels'->(-1)->'hitPointRollAdjustment') IS DISTINCT FROM 'number'
        THEN EXIT validate_patch; END IF;
      ELSIF change - ARRAY['kind','levels','specialization','increase'] <> '{}' OR
        jsonb_array_length(change->'levels') IS DISTINCT FROM jsonb_array_length(patch->'levels') OR
        jsonb_array_length(patch->'levels')=0 THEN EXIT validate_patch;
      END IF;
      IF EXISTS (SELECT FROM jsonb_array_elements(patch->'levels') GROUP BY value->>'id' HAVING count(*)>1)
      THEN EXIT validate_patch; END IF;
      IF path IS NOT NULL AND (
        jsonb_typeof(path)<>'object' OR path - ARRAY['levelId','subclass','technique','classTechnique'] <> '{}' OR
        jsonb_typeof(path->'levelId') IS DISTINCT FROM 'string' OR
        path->>'levelId' IS DISTINCT FROM (SELECT value->>'id' FROM jsonb_array_elements(patch->'levels') WITH ORDINALITY
          WHERE value->>'classId'='core:class:ranger:2024' ORDER BY ordinality OFFSET 2 LIMIT 1) OR
        (path ? 'subclass' AND NOT coalesce(path->>'subclass' IN ('warden','mirror','scout'),false)) OR
        (path ? 'classTechnique' AND NOT coalesce(path->>'classTechnique' IN ('trail','watch'),false)) OR
        (path ? 'technique' AND NOT coalesce((path->>'subclass',path->>'technique') IN (('warden','ward'),('mirror','reflect')),false)))
      THEN EXIT validate_patch; END IF;
      IF increase IS NOT NULL AND (
        jsonb_typeof(increase)<>'object' OR increase - ARRAY['levelId','values'] <> '{}' OR
        jsonb_typeof(increase->'values') IS DISTINCT FROM 'object' OR
        jsonb_typeof(increase->'levelId') IS DISTINCT FROM 'string' OR
        increase->>'levelId' IS DISTINCT FROM (SELECT value->>'id' FROM jsonb_array_elements(patch->'levels') WITH ORDINALITY
          WHERE value->>'classId'='core:class:ranger:2024' ORDER BY ordinality OFFSET 3 LIMIT 1))
      THEN EXIT validate_patch; END IF;
      FOR idx IN 0..jsonb_array_length(patch->'levels')-1 LOOP
        CONTINUE WHEN change->>'kind'='gain' AND idx < jsonb_array_length(original->'levels');
        previous := original->'levels'->idx;
        proposed := patch->'levels'->idx;
        IF jsonb_typeof(proposed) IS DISTINCT FROM 'object' OR
          jsonb_typeof(proposed->'classId') IS DISTINCT FROM 'string' OR
          NOT coalesce(proposed->>'id' ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$',false) OR
          proposed - ARRAY['id','classId','hitPointMethod','hitPointRoll','hitPointRollAdjustment','subclass','selections'] <> '{}'
        THEN EXIT validate_patch; END IF;
        IF proposed->>'classId'='' OR (idx=0 AND proposed ?| ARRAY['hitPointRoll','hitPointRollAdjustment','hitPointMethod']) OR
          (idx>0 AND (NOT proposed ?& ARRAY['hitPointRoll','hitPointRollAdjustment'] OR
            (proposed ? 'hitPointMethod' AND proposed->'hitPointMethod'<>'"fixed"') OR
            EXISTS (SELECT FROM jsonb_each(proposed) WHERE key IN ('hitPointRoll','hitPointRollAdjustment')
              AND NOT (value='"unknown"' AND change->>'kind'='levels' AND (key<>'hitPointRoll' OR NOT proposed ? 'hitPointMethod'))
              AND (jsonb_typeof(value)<>'number' OR CASE WHEN value::text ~ '^[0-9]{1,16}$'
                THEN value::text::numeric > 9007199254740991 OR (key='hitPointRoll' AND value='0') ELSE true END)))) OR
          (previous ? 'selections' AND
            (SELECT count(*) FROM jsonb_array_elements(original->'levels') WITH ORDINALITY WHERE ordinality<=idx AND value->'classId'=previous->'classId') <>
            (SELECT count(*) FROM jsonb_array_elements(patch->'levels') WITH ORDINALITY WHERE ordinality<=idx AND value->'classId'=proposed->'classId'))
        THEN EXIT validate_patch; END IF;
        IF change->>'kind'='gain' THEN CONTINUE; END IF;
        answers := coalesce(previous->'selections','{}');
        IF path->>'levelId'=proposed->>'id' THEN
          answers := (answers - ARRAY['subclass','technique']) ||
            jsonb_strip_nulls(jsonb_build_object('subclass',path->'subclass','technique',path->'classTechnique'));
          IF proposed->'subclass' IS DISTINCT FROM
             (CASE WHEN path ? 'technique' THEN jsonb_build_object('selections',jsonb_build_object('technique',path->'technique')) END)
          THEN EXIT validate_patch; END IF;
        ELSIF proposed->'subclass' IS DISTINCT FROM previous->'subclass' THEN EXIT validate_patch;
        END IF;
        IF increase->>'levelId'=proposed->>'id' THEN
          IF answers ? 'feat' AND answers#>>'{feat,featId}' IS DISTINCT FROM 'core:feat:ability-score-improvement:2024'
          THEN EXIT validate_patch; END IF;
          answers := answers - 'feat';
          IF increase->'values' <> '{}' THEN
            answers := answers || jsonb_build_object('feat',jsonb_build_object(
              'id',coalesce(previous#>>'{selections,feat,id}',request->>'operation'),
              'featId','core:feat:ability-score-improvement:2024',
              'selections',jsonb_build_object('abilityScoreIncrease',increase->'values')));
          END IF;
        END IF;
        IF proposed->'selections' IS DISTINCT FROM nullif(answers,'{}') OR (previous IS NOT NULL AND proposed->'id' IS DISTINCT FROM previous->'id') OR
           proposed#>'{selections,spells}' IS DISTINCT FROM previous#>'{selections,spells}' OR
           (previous ? 'selections' AND proposed->'classId' IS DISTINCT FROM previous->'classId') OR
           (change->>'kind'='levels' AND
             proposed - ARRAY['selections','subclass'] IS DISTINCT FROM change->'levels'->idx)
        THEN EXIT validate_patch; END IF;
      END LOOP;
    WHEN 'missing-health' THEN
      -- A missing value may be supplied once. Zero is already known.
      IF patch - ARRAY['current','temporary'] <> '{}' OR patch='{}' OR patch IS DISTINCT FROM change->'values' OR
         EXISTS (SELECT FROM jsonb_each(patch) WHERE original->'health' ? key
           OR jsonb_typeof(value)<>'number' OR CASE WHEN value::text ~ '^[0-9]{1,16}$' THEN value::text::numeric > 9007199254740991 ELSE true END)
      THEN EXIT validate_patch; END IF;
      patch := jsonb_build_object('health',coalesce(original->'health','{}') || patch);
    ELSE EXIT validate_patch;
    END CASE;
    IF EXISTS (SELECT FROM jsonb_each(coalesce(patch->'baseAbilities',choice->'increases',increase->'values','{}'))
       WHERE key NOT IN ('strength','dexterity','constitution','intelligence','wisdom','charisma')
       OR jsonb_typeof(value)<>'number' OR CASE WHEN value::text ~ '^[1-9][0-9]{0,15}$' THEN value::text::numeric > 9007199254740991 ELSE true END)
    THEN EXIT validate_patch; END IF;
    result := 'saved';
    EXCEPTION WHEN data_exception THEN result := 'invalid';
    END validate_patch;
  END IF;
  IF result='saved' THEN
    changed := original || patch;
    IF patch->'armorAdjustment'='null'::jsonb THEN changed := changed - 'armorAdjustment'; END IF;
    IF changed IS DISTINCT FROM original THEN
      UPDATE app.characters SET data=changed WHERE id=target AND owner_id=account AND revision=actual;
      IF NOT FOUND THEN RAISE serialization_failure; END IF;
    END IF;
  END IF;
  INSERT INTO app.correction_receipts(owner_id,operation,fingerprint,outcome)
    VALUES(account,operation_id,signature,result);
  RETURN result;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.correct_character(uuid,uuid,bigint,jsonb,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.correct_character(uuid,uuid,bigint,jsonb,jsonb,text) TO mira_app;
