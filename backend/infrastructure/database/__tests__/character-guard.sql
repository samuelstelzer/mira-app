-- Run as mira_app on the isolated migration target. Roll back all synthetic rows.
BEGIN;
DO $test$
DECLARE
  account uuid := gen_random_uuid();
  target uuid := gen_random_uuid();
  ctx uuid := gen_random_uuid();
  op uuid := gen_random_uuid();
  request jsonb := jsonb_build_object('operation',op,'basis',repeat('a',64),'change',
    '{"kind":"training","edit":{"action":"record","value":{"category":"language","target":"Sylvan","rank":"trained"}}}'::jsonb);
  original jsonb := '{"kind":"partial","baseAbilities":{"strength":9},"levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test","selections":{"technique":"trail"}}],
    "slotBalances":[{"rank":1,"remaining":0}],"hitDice":[{"classId":"test","remaining":1}],
    "counters":[{"sourceId":"test","key":"focus","remaining":2}],
    "training":{"entries":[],"grants":[{"source":"test"}]}}';
  patch jsonb := jsonb_set(jsonb_build_object('training',original->'training'),'{training,entries}',
    jsonb_build_array((request#>'{change,edit,value}') || jsonb_build_object('id',op,'acquired',false)));
  input jsonb;
  key text;
  value jsonb;
BEGIN
  INSERT INTO app.accounts(id,email,password_hash) VALUES(account,'Guard@example.test','fixture');
  INSERT INTO app.rule_contexts(id) VALUES(ctx);
  INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
    VALUES(target,account,ctx,'Guard',original,2);
  IF app.correct_character(gen_random_uuid(),target,1,request,patch,'saved')<>'denied' OR
     app.correct_character(account,gen_random_uuid(),1,request,patch,'saved')<>'denied'
    THEN RAISE EXCEPTION 'Foreign correction'; END IF;
  FOREACH key IN ARRAY ARRAY['health','counters','slotBalances','hitDice','origin','levels','hitPointBonus'] LOOP
    input := request || jsonb_build_object('operation',gen_random_uuid());
    IF app.correct_character(account,target,1,input,patch || jsonb_build_object(key,'[]'::jsonb),'saved')<>'invalid'
      THEN RAISE EXCEPTION 'Accepted protected field %',key; END IF;
    IF app.correct_character(account,target,1,input || '{"change":{"kind":"scores","baseAbilities":{}}}','{"baseAbilities":{}}','saved')<>'conflict'
      THEN RAISE EXCEPTION 'Reused rejection'; END IF;
  END LOOP;
  FOR input,value IN VALUES
    ('{"kind":"levels","levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test"},{"id":"00000000-0000-4000-8000-000000000034","classId":"test"}]}'::jsonb,
     '{"levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test","selections":{"technique":"trail"}},{"id":"00000000-0000-4000-8000-000000000034","classId":"test"}]}'::jsonb),
    ('{"kind":"levels","levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test"}],"specialization":{"levelId":"00000000-0000-4000-8000-000000000033"}}',
     '{"levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test"}]}'),
    ('{"kind":"levels","levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test"}],"increase":{"levelId":"00000000-0000-4000-8000-000000000033"}}',
     '{"levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test","selections":{"technique":"trail"}}]}'),
    ('{"kind":"origin"}'::jsonb,'{"origin":{}}'::jsonb),
    ('{"kind":"origin","choice":{"creationRules":"2024","speciesId":"s","backgroundId":"b","increases":{}}}',
     '{"origin":{"creationRules":"2014","species":{"speciesId":"s"},"background":{"backgroundId":"b"}}}'),
    ('{"kind":"scores","baseAbilities":{"strength":10}}','{"baseAbilities":{"strength":12}}'),
    ('{"kind":"levels","levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test"}]}',
     '{"levels":[{"id":"00000000-0000-4000-8000-000000000033","classId":"test"}]}')
  LOOP
    IF app.correct_character(account,target,1,request || jsonb_build_object('operation',gen_random_uuid(),'change',input),value,'saved')<>'invalid'
      THEN RAISE EXCEPTION 'Unbound change'; END IF;
  END LOOP;
  IF app.correct_character(account,target,0,request || jsonb_build_object('operation',gen_random_uuid()),patch,'saved')<>'conflict'
    THEN RAISE EXCEPTION 'Stale correction'; END IF;
  IF NOT EXISTS (SELECT FROM app.characters WHERE id=target AND data=original AND revision=1)
    THEN RAISE EXCEPTION 'Rejection changed data'; END IF;
  IF app.correct_character(account,target,1,request,patch,'saved')<>'saved' THEN RAISE EXCEPTION 'Language rejected'; END IF;
  IF app.correct_character(account,target,1,request,patch,'saved')<>'saved' OR
     app.correct_character(account,target,2,request || jsonb_build_object('basis',repeat('b',64)),patch,'saved')<>'conflict'
    THEN RAISE EXCEPTION 'Receipt mismatch'; END IF;
  IF app.correct_character(account,target,2,request || jsonb_build_object('operation',gen_random_uuid(),
      'change','{"kind":"scores","baseAbilities":{"strength":9}}'::jsonb),'{"baseAbilities":{"strength":9}}','saved')<>'saved'
    THEN RAISE EXCEPTION 'Unchanged input rejected'; END IF;
  IF NOT EXISTS (SELECT FROM app.characters WHERE id=target AND data=(original || patch) AND revision=2)
    THEN RAISE EXCEPTION 'Independent input lost or revision changed twice'; END IF;
  FOREACH key IN ARRAY ARRAY['current','temporary'] LOOP
    value := jsonb_build_object(key,0);
    input := request || jsonb_build_object('operation',gen_random_uuid(),'change',
      jsonb_build_object('kind','missing-health','values',value));
    IF app.correct_character(account,target,app.lock_character(account,target),input,value,'saved')<>'saved'
      THEN RAISE EXCEPTION 'Missing health rejected'; END IF;
    value := jsonb_build_object(key,5);
    input := request || jsonb_build_object('operation',gen_random_uuid(),'change',
      jsonb_build_object('kind','missing-health','values',value));
    IF app.correct_character(account,target,app.lock_character(account,target),input,value,'saved')<>'invalid'
      THEN RAISE EXCEPTION 'Known zero replaced'; END IF;
  END LOOP;
  IF NOT EXISTS (SELECT FROM app.characters WHERE id=target AND revision=4 AND data->'health'='{"current":0,"temporary":0}')
    THEN RAISE EXCEPTION 'Missing health not supplied independently'; END IF;
  value := jsonb_build_array((original->'levels'->0) - 'selections',
    '{"id":"00000000-0000-4000-8000-000000000034","classId":"test","hitPointRoll":"unknown","hitPointRollAdjustment":0}'::jsonb);
  FOR idx IN 1..2 LOOP
    IF idx=1 THEN value := jsonb_set(value,'{1,hitPointMethod}','"fixed"');
    ELSE value := value #- '{1,hitPointMethod}'; END IF;
    input := request || jsonb_build_object('operation',gen_random_uuid(),'change',jsonb_build_object('kind','levels','levels',value));
    IF app.correct_character(account,target,4,input,jsonb_build_object('levels',jsonb_set(value,'{0}',original->'levels'->0)),'saved')
      IS DISTINCT FROM (CASE WHEN idx=1 THEN 'invalid' ELSE 'saved' END)
      THEN RAISE EXCEPTION 'Unknown historic roll and fixed method'; END IF;
  END LOOP;
  value := '{"id":"00000000-0000-4000-8000-000000000035","classId":"test","hitPointRoll":5}';
  input := request || jsonb_build_object('operation',gen_random_uuid(),'change',jsonb_build_object('kind','gain','level',value));
  SELECT jsonb_build_object('levels',(data->'levels') || (value || '{"hitPointRollAdjustment":0}')) INTO patch FROM app.characters WHERE id=target;
  IF app.correct_character(account,target,5,input,patch,'saved')<>'saved'
    THEN RAISE EXCEPTION 'A gain revalidated unknown historic rolls'; END IF;
END $test$;
ROLLBACK;
